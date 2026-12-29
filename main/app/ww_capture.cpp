#include "app/ww_capture.h"

#include <atomic>
#include <cstdio>
#include <cstring>
#include <fcntl.h>
#include <sys/stat.h>
#include <unistd.h>

#include "app/voice_assist_logic.h"
#include "esp_heap_caps.h"
#include "esp_log.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/idf_additions.h"
#include "freertos/semphr.h"
#include "freertos/task.h"

namespace ww_capture {
namespace {

constexpr const char *TAG = "ww_cap";
constexpr const char *kDir = "/sdcard/wakeword";
constexpr uint32_t kRate = 16000;
constexpr size_t kPreSamples = 2 * kRate;
constexpr size_t kPostSamples = kRate;
constexpr size_t kTotal = kPreSamples + kPostSamples;
// Sous le seuil de détection (alexa.json) mais nettement au-dessus du bruit de la pièce
// (meilleurs scores TV/silence relevés : 0,00-0,27).
constexpr float kTrigger = 0.4f;
// Ou dès qu'on parle près de la tablette (crête > -21 dBFS) : les « Alexa »
// ratés restent sous 0,4 et ne seraient jamais gardés (2026-11-29 18:15,
// deux voix, scores 0,00-0,15).
constexpr int16_t kLoudPeak = 3000;
constexpr int64_t kCooldownUs = 20 * 1000000LL;
constexpr int kMaxPerBoot = 30;

int16_t *s_pre_store = nullptr;
int16_t *s_buf = nullptr; // capture complète, remise à la tâche d'écriture
voice_logic::PcmFifo *s_pre = nullptr;
size_t s_post_left = 0;
size_t s_len = 0;
float s_peak_score = 0.0f;
bool s_by_level = false;
int64_t s_next_ok = 0;
int s_count = 0;
std::atomic<bool> s_writing{false};
SemaphoreHandle_t s_go = nullptr;

void writer_task(void *) {
  for (;;) {
    xSemaphoreTake(s_go, portMAX_DELAY);
    mkdir(kDir, 0775); // déjà là : EEXIST, sans importance
    char path[64];
    snprintf(path, sizeof path, "%s/cap_%02d_%02d%s.raw", kDir, s_count,
             static_cast<int>(s_peak_score * 100), s_by_level ? "_niv" : "");
    // POSIX et non stdio : le tampon de picolibc déborde d'un octet en
    // écriture (cf. app/call_history.cpp).
    const int fd = open(path, O_WRONLY | O_CREAT | O_TRUNC, 0664);
    if (fd < 0) {
      ESP_LOGW(TAG, "%s non créé", path);
    } else {
      const size_t bytes = s_len * sizeof(int16_t);
      const ssize_t w = write(fd, s_buf, bytes);
      close(fd);
      ESP_LOGI(TAG, "%s : %d octets (score %.2f)", path, static_cast<int>(w),
               static_cast<double>(s_peak_score));
    }
    s_writing.store(false);
  }
}

} // namespace

bool init() {
  s_pre_store = static_cast<int16_t *>(
      heap_caps_malloc(kPreSamples * sizeof(int16_t), MALLOC_CAP_SPIRAM));
  s_buf = static_cast<int16_t *>(
      heap_caps_malloc(kTotal * sizeof(int16_t), MALLOC_CAP_SPIRAM));
  s_go = xSemaphoreCreateBinary();
  if (s_pre_store == nullptr || s_buf == nullptr || s_go == nullptr) {
    ESP_LOGE(TAG, "mémoire : captures indisponibles");
    return false;
  }
  static voice_logic::PcmFifo pre(s_pre_store, kPreSamples);
  s_pre = &pre;
  // Cœur 0, priorité 1 : jamais urgent. Pile PSRAM 8 Ko : FATFS (règle projet).
  if (xTaskCreatePinnedToCoreWithCaps(writer_task, "ww_cap", 8192, nullptr, 1,
                                      nullptr, 0, MALLOC_CAP_SPIRAM) != pdPASS) {
    ESP_LOGE(TAG, "tâche non créée : captures indisponibles");
    s_pre = nullptr;
    return false;
  }
  return true;
}

void feed(const int16_t *pcm, size_t n, float score) {
  if (s_pre == nullptr) {
    return;
  }
  if (s_post_left > 0) {
    // Capture en cours : la suite va directement dans le tampon final.
    const size_t k = n < s_post_left ? n : s_post_left;
    memcpy(s_buf + s_len, pcm, k * sizeof(int16_t));
    s_len += k;
    s_post_left -= k;
    if (score > s_peak_score) {
      s_peak_score = score;
    }
    if (s_post_left == 0) {
      s_writing.store(true);
      xSemaphoreGive(s_go);
    }
    return;
  }
  s_pre->push(pcm, n);
  const int64_t now = esp_timer_get_time();
  int16_t peak = 0;
  for (size_t i = 0; i < n; i++) {
    const int16_t a = pcm[i] < 0 ? static_cast<int16_t>(-(pcm[i] + 1)) : pcm[i];
    if (a > peak) {
      peak = a;
    }
  }
  const bool by_score = score >= kTrigger;
  if ((!by_score && peak < kLoudPeak) || now < s_next_ok ||
      s_count >= kMaxPerBoot || s_writing.load()) {
    return;
  }
  s_by_level = !by_score;
  // Déclenchement : 2 s d'avant (trame courante comprise) puis 1 s d'après.
  s_len = 0;
  while (s_pre->size() > 0) {
    size_t k = 0;
    const int16_t *p = s_pre->peek(&k);
    memcpy(s_buf + s_len, p, k * sizeof(int16_t));
    s_len += k;
    s_pre->consume(k);
  }
  s_pre->clear();
  s_post_left = kPostSamples;
  s_peak_score = score;
  s_next_ok = now + kCooldownUs;
  s_count++;
}

} // namespace ww_capture
