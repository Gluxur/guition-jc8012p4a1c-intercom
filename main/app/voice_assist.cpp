#include "app/voice_assist.h"

#include <atomic>
#include <cstring>

#include "app/audio_pipeline.h"
#include "app/camera_session.h"
#include "app/mic_session.h"
#include "bsp.h"
#include "esp_log.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/idf_additions.h"
#include "freertos/queue.h"
#include "freertos/task.h"
#include "media/ringtone.h"
#include "net/esphome_api.h"
#include "net/esphome_voice_pb.h"
#include "sys/ota_ctrl.h"
#include "sys/prefs.h"

namespace voice_assist {
namespace {

constexpr const char *TAG = "voice";

constexpr uint32_t kWideRate = 16000;
constexpr uint32_t kNarrowRate = 8000;
// 32 ms à 16 kHz : la trame d'esphome, et ce que HA rechunke de toute façon.
constexpr size_t kChunkSamples = 512;
constexpr TickType_t kIdlePoll = pdMS_TO_TICKS(50);
// Bilan audio périodique pendant l'envoi : une trame perdue = anneau plein,
// donc socket non inscriptible (Wi-Fi lent). 30 s : diagnostic, pas de spam.
constexpr int64_t kAudioStatsUs = 30000000;

enum class Kind : uint8_t { kSubscribe, kResponse, kEvent };

struct Msg {
  Kind kind;
  bool flag; // kSubscribe : abonné ; kResponse : ok
  esphome_voice::EventMsg ev;
};

QueueHandle_t s_q = nullptr;
std::atomic<bool> s_streaming{false};

// Retour à l'écran, écrit par la tâche micro, lu par le timer LVGL.
portMUX_TYPE s_fb_mux = portMUX_INITIALIZER_UNLOCKED;
voice_logic::Fb s_fb = voice_logic::Fb::kHidden;
char s_fb_text[192] = {};
uint32_t s_fb_seq = 0;

void post(const Msg &m) {
  // Tâche du serveur API : jamais bloquer. File pleine = la tâche micro est
  // en retard de 8 événements, perdre le plus récent est sans conséquence
  // (RUN_END relance de toute façon après le délai de démarrage).
  if (s_q != nullptr && xQueueSend(s_q, &m, 0) != pdTRUE) {
    ESP_LOGW(TAG, "file d'événements pleine");
  }
}

void hook_subscribe(bool on) {
  Msg m{};
  m.kind = Kind::kSubscribe;
  m.flag = on;
  post(m);
}

void hook_response(bool ok) {
  Msg m{};
  m.kind = Kind::kResponse;
  m.flag = ok;
  post(m);
}

void hook_event(const esphome_voice::EventMsg &ev) {
  Msg m{};
  m.kind = Kind::kEvent;
  m.ev = ev;
  post(m);
}

const esphome_api::VoiceHooks kHooks = {
    .on_subscribe = hook_subscribe,
    .on_response = hook_response,
    .on_event = hook_event,
};

// Le codec n'est à personne d'autre : ni sonnerie (purge comprise), ni flux
// distant, ni session caméra (même sans appel : budget MJPEG), ni backchannel
// micro, ni OTA.
bool audio_free() {
  return audio_pipeline::idle() && !ringtone::is_ringing() &&
         !camera_session::active() && !mic_session::active() &&
         !ota_ctrl::in_progress();
}

// Réévalué par Bsp::set_sample_rate SOUS son mutex : une sonnerie arrivée
// entre notre décision et la bascule l'emporte.
bool wide_veto() { return !audio_free(); }

void publish_feedback(const voice_logic::Machine &m) {
  taskENTER_CRITICAL(&s_fb_mux);
  if (s_fb_seq != m.fb_seq()) {
    s_fb = m.feedback();
    strlcpy(s_fb_text, m.fb_text(), sizeof s_fb_text);
    s_fb_seq = m.fb_seq();
  }
  taskEXIT_CRITICAL(&s_fb_mux);
}

void handle(voice_logic::Machine &m, const Msg &msg, bool *subscribed,
            int64_t now) {
  switch (msg.kind) {
  case Kind::kSubscribe:
    *subscribed = msg.flag;
    if (!msg.flag) {
      m.on_unsubscribed();
    }
    ESP_LOGI(TAG, "Home Assistant %s", msg.flag ? "abonné" : "désabonné");
    break;
  case Kind::kResponse:
    m.on_response(msg.flag, now);
    if (msg.flag) {
      ESP_LOGI(TAG, "pipeline accepté, envoi du micro");
    } else {
      ESP_LOGW(TAG, "HA a refusé le démarrage du pipeline");
    }
    break;
  case Kind::kEvent:
    m.on_event(msg.ev, now);
    if (msg.ev.type == static_cast<uint32_t>(esphome_voice::Event::kWakeWordEnd)) {
      ESP_LOGI(TAG, "wake word");
      // Écran en veille : le retour serait invisible.
      bsp::Bsp &b = bsp::Bsp::instance();
      if (!b.display_on()) {
        b.restore_backlight();
      }
    } else if (msg.ev.type == static_cast<uint32_t>(esphome_voice::Event::kSttEnd)) {
      ESP_LOGI(TAG, "compris : \"%s\"", msg.ev.text);
    } else if (msg.ev.type ==
               static_cast<uint32_t>(esphome_voice::Event::kTtsStart)) {
      ESP_LOGI(TAG, "réponse : \"%s\"", msg.ev.text);
    } else if (msg.ev.type ==
               static_cast<uint32_t>(esphome_voice::Event::kRunEnd)) {
      ESP_LOGI(TAG, "fin du run");
    } else if (msg.ev.type == static_cast<uint32_t>(esphome_voice::Event::kError) &&
               msg.ev.code[0] != '\0') {
      ESP_LOGI(TAG, "erreur HA %s : %s", msg.ev.code, msg.ev.message);
    }
    break;
  }
}

void mic_task(void *) {
  static int16_t pcm[kChunkSamples];
  voice_logic::Machine m;
  bool subscribed = false;
  bsp::Bsp &b = bsp::Bsp::instance();
  uint32_t sent = 0;
  uint32_t lost = 0;
  voice_logic::Level level;
  int64_t stats_at = 0;
  for (;;) {
    const int64_t now = esp_timer_get_time();
    Msg msg;
    while (xQueueReceive(s_q, &msg, 0) == pdTRUE) {
      handle(m, msg, &subscribed, now);
    }
    const voice_logic::Action a =
        m.tick(prefs::voice_assistant(), subscribed, audio_free(), now);
    if (a == voice_logic::Action::kStart) {
      ESP_LOGI(TAG, "démarrage d'un run");
      if (!esphome_api::voice_start(esphome_voice::kRequestUseWakeWord,
                                    nullptr)) {
        m.on_response(false, now);
      }
      sent = lost = 0;
      level = voice_logic::Level();
      stats_at = now + kAudioStatsUs;
    } else if (a == voice_logic::Action::kStop) {
      ESP_LOGI(TAG, "arrêt du run (voie occupée ou désactivé)");
      esphome_api::voice_stop();
    }
    if (m.wants_audio() && stats_at != 0 && now >= stats_at) {
      ESP_LOGI(TAG,
               "audio 30 s : %lu trames envoyées, %lu perdues, niveau crête "
               "%d dBFS, moyen %d dBFS",
               (unsigned long)sent, (unsigned long)lost, level.peak_dbfs(),
               level.rms_dbfs());
      sent = lost = 0;
      level = voice_logic::Level();
      stats_at = now + kAudioStatsUs;
    }
    publish_feedback(m);
    s_streaming.store(m.wants_audio());

    if (!m.wants_wide()) {
      // Hors run : le codec revient au défaut du boot, que tout le reste
      // suppose. Sans veto : 8 kHz est ce que veulent tous les autres.
      if (b.sample_rate() != kNarrowRate) {
        b.set_sample_rate(kNarrowRate);
      }
      vTaskDelay(kIdlePoll);
      continue;
    }
    if (b.sample_rate() != kWideRate &&
        b.set_sample_rate(kWideRate, wide_veto) != ESP_OK) {
      // Refusé (sonnerie arrivée) : le tick suivant voit la voie occupée et
      // arrête le run.
      vTaskDelay(kIdlePoll);
      continue;
    }
    // La lecture cadence la boucle (32 ms, horloge du codec).
    if (b.read_pcm(pcm, kChunkSamples) != ESP_OK) {
      vTaskDelay(pdMS_TO_TICKS(20));
      continue;
    }
    // Une bascule à 8 kHz a pu tomber pendant la lecture : trame inutilisable.
    if (m.wants_audio() && b.sample_rate() == kWideRate) {
      level.add(pcm, kChunkSamples);
      if (esphome_api::voice_audio(pcm, kChunkSamples) == kChunkSamples) {
        sent++;
      } else {
        lost++;
      }
    }
  }
}

} // namespace

bool init() {
  s_q = xQueueCreateWithCaps(8, sizeof(Msg), MALLOC_CAP_SPIRAM);
  if (s_q == nullptr) {
    ESP_LOGE(TAG, "file non créée : assistant vocal indisponible");
    return false;
  }
  // Cœur 1, priorité 3 : ne tourne qu'hors appel, quand peer_loop/mjpeg_rnd
  // dorment ; sous aud_render (6) qui doit garder la main sur la sonnerie.
  // Pile en PSRAM : ni FATFS, ni NVS, ni esp-sr ici.
  if (xTaskCreatePinnedToCoreWithCaps(mic_task, "voice_mic", 6 * 1024, nullptr,
                                      3, nullptr, 1,
                                      MALLOC_CAP_SPIRAM) != pdPASS) {
    ESP_LOGE(TAG, "tâche non créée : assistant vocal indisponible");
    return false;
  }
  return true;
}

const esphome_api::VoiceHooks *hooks() { return &kHooks; }

bool streaming() { return s_streaming.load(); }

voice_logic::Fb feedback(char *text, size_t cap, uint32_t *seq) {
  taskENTER_CRITICAL(&s_fb_mux);
  const voice_logic::Fb fb = s_fb;
  strlcpy(text, s_fb_text, cap);
  *seq = s_fb_seq;
  taskEXIT_CRITICAL(&s_fb_mux);
  return fb;
}

} // namespace voice_assist
