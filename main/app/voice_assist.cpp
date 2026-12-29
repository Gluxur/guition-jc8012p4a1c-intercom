#include "app/voice_assist.h"

#include <atomic>
#include <cstring>

#include "app/audio_pipeline.h"
#include "app/camera_session.h"
#include "app/mic_session.h"
#include "app/wake_word.h"
#include "app/ww_capture.h"
#include "bsp.h"
#include "esp_heap_caps.h"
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
// Wake word local : l'audio qui suit le mot attend l'acceptation de HA
// (quelques dizaines de ms d'habitude, kStartTimeoutUs au pire). 2 s en PSRAM
// couvrent le début de la commande même sur un Wi-Fi lent ; au-delà le plus
// ancien est perdu, jamais la tâche micro bloquée.
constexpr size_t kPendingSamples = 2 * kWideRate;
int16_t *s_pending = nullptr;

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
char s_fb_heard[192] = {};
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

void wake_screen() {
  // Écran en veille : le retour serait invisible.
  bsp::Bsp &b = bsp::Bsp::instance();
  if (!b.display_on()) {
    b.restore_backlight();
  }
}

void publish_feedback(const voice_logic::Machine &m) {
  taskENTER_CRITICAL(&s_fb_mux);
  if (s_fb_seq != m.fb_seq()) {
    s_fb = m.feedback();
    strlcpy(s_fb_text, m.fb_text(), sizeof s_fb_text);
    strlcpy(s_fb_heard, m.fb_heard(), sizeof s_fb_heard);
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
      wake_screen();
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

// Mode local : envoie ce que l'API accepte de la file, sans jamais attendre
// (voice_audio prend moins quand son anneau est plein). Rend les échantillons
// partis.
size_t drain_pending(voice_logic::PcmFifo &f) {
  size_t total = 0;
  while (f.size() > 0) {
    size_t n = 0;
    const int16_t *p = f.peek(&n);
    const size_t took = esphome_api::voice_audio(p, n);
    f.consume(took);
    total += took;
    if (took < n) {
      break;
    }
  }
  return total;
}

void mic_task(void *) {
  static int16_t pcm[kChunkSamples];
  voice_logic::Machine m;
  const bool local = wake_word::ready();
  m.set_local(local);
  voice_logic::PcmFifo pending(s_pending, local ? kPendingSamples : 0);
  bool was_listening = false;
  int64_t ww_stats_at = 0;
  voice_logic::Level ww_level; // niveau du micro pendant l'écoute locale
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
    if (m.wants_detection() && !was_listening) {
      // Reprise de l'écoute : rien de l'audio d'avant (fin du mot précédent,
      // commande) ne doit compter pour la prochaine détection.
      wake_word::reset();
      ww_stats_at = now + kAudioStatsUs;
    }
    was_listening = m.wants_detection();
    if (m.wants_detection() && now >= ww_stats_at) {
      const wake_word::Stats st = wake_word::take_stats();
      ESP_LOGI(TAG,
               "écoute 30 s : meilleur score %.2f, %lu inférences, moy %lu us, "
               "max %lu us, micro crête %d dBFS moyen %d dBFS",
               static_cast<double>(st.best), (unsigned long)st.inferences,
               (unsigned long)st.avg_us, (unsigned long)st.max_us,
               ww_level.peak_dbfs(), ww_level.rms_dbfs());
      ww_level = voice_logic::Level();
      ww_stats_at = now + kAudioStatsUs;
    }
    if (m.wants_audio() && stats_at != 0 && now >= stats_at) {
      if (local) {
        lost = static_cast<uint32_t>(pending.dropped() / kChunkSamples);
      }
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
    if (b.sample_rate() != kWideRate) {
      continue;
    }
    if (local) {
      bool heard = false;
      if (m.wants_detection()) {
        heard = wake_word::process(pcm, kChunkSamples);
        ww_level.add(pcm, kChunkSamples);
        // Son brut du micro, celui que reçoit le modèle.
        ww_capture::feed(pcm, kChunkSamples, heard ? 1.0f : wake_word::score());
      }
      if (heard && m.on_wake_word(now) == voice_logic::Action::kStart) {
        ESP_LOGI(TAG, "wake word local, démarrage d'un run");
        wake_screen();
        pending.clear();
        sent = lost = 0;
        level = voice_logic::Level();
        stats_at = now + kAudioStatsUs;
        if (!esphome_api::voice_start(esphome_voice::kRequestUseVad,
                                      wake_word::phrase())) {
          m.on_response(false, now);
        }
        continue; // la trame du mot lui-même ne fait pas partie de la commande
      }
      if (m.state() == voice_logic::State::kStarting) {
        pending.push(pcm, kChunkSamples);
      } else if (m.wants_audio()) {
        level.add(pcm, kChunkSamples);
        pending.push(pcm, kChunkSamples);
        sent += static_cast<uint32_t>(drain_pending(pending) / kChunkSamples);
      }
      continue;
    }
    if (m.wants_audio()) {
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
  // Après le montage de la carte SD (modèle de remplacement éventuel). Échec
  // = mode HA : micro en continu, wake word chez HA, comme avant.
  if (wake_word::init()) {
    (void)ww_capture::init(); // diagnostic : son échec n'empêche rien
    s_pending = static_cast<int16_t *>(heap_caps_malloc(
        kPendingSamples * sizeof(int16_t), MALLOC_CAP_SPIRAM));
    if (s_pending == nullptr) {
      ESP_LOGE(TAG, "file d'attente audio non allouée");
      return false;
    }
  } else {
    ESP_LOGW(TAG, "wake word local indisponible : wake word de Home Assistant");
  }
  // Cœur 1, priorité 3 : ne tourne qu'hors appel, quand peer_loop/mjpeg_rnd
  // dorment ; sous aud_render (6) qui doit garder la main sur la sonnerie.
  // Pile en PSRAM : ni FATFS, ni NVS, ni esp-sr ici. 12 Ko : les noyaux
  // TFLite Micro du wake word local tournent sur cette pile.
  if (xTaskCreatePinnedToCoreWithCaps(mic_task, "voice_mic", 12 * 1024, nullptr,
                                      3, nullptr, 1,
                                      MALLOC_CAP_SPIRAM) != pdPASS) {
    ESP_LOGE(TAG, "tâche non créée : assistant vocal indisponible");
    return false;
  }
  return true;
}

const esphome_api::VoiceHooks *hooks() { return &kHooks; }

bool streaming() { return s_streaming.load(); }

voice_logic::Fb feedback(char *text, char *heard, size_t cap, uint32_t *seq) {
  taskENTER_CRITICAL(&s_fb_mux);
  const voice_logic::Fb fb = s_fb;
  strlcpy(text, s_fb_text, cap);
  strlcpy(heard, s_fb_heard, cap);
  *seq = s_fb_seq;
  taskEXIT_CRITICAL(&s_fb_mux);
  return fb;
}

bool feedback_visible() {
  taskENTER_CRITICAL(&s_fb_mux);
  const bool visible = s_fb != voice_logic::Fb::kHidden;
  taskEXIT_CRITICAL(&s_fb_mux);
  return visible;
}

} // namespace voice_assist
