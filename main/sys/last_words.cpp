#include "sys/last_words.h"

#include <atomic>
#include <cstring>

#include "esp_attr.h"
#include "esp_heap_caps.h"
#include "esp_log.h"
#include "esp_system.h"
#include "freertos/FreeRTOS.h"
#include "sys/tail_ring.h"

namespace last_words {
namespace {

constexpr char TAG[] = "last_words";

// ~30 lignes : assez pour voir l'erreur et ce qui la précède. Mémoire LP
// comme crumb : survit au reset logiciel et aux watchdogs, pas à la mise sous
// tension (magic invalide, détecté par tail_ring::valid).
constexpr size_t kBytes = 3072;
RTC_NOINIT_ATTR tail_ring::Store<kBytes> s_store;

portMUX_TYPE s_mux = portMUX_INITIALIZER_UNLOCKED;
std::atomic<bool> s_armed{false};

} // namespace

void capture(const char *line, size_t len) {
  if (len == 0 || !s_armed.load(std::memory_order_relaxed)) {
    return;
  }
  portENTER_CRITICAL(&s_mux);
  tail_ring::append(s_store, line, len);
  portEXIT_CRITICAL(&s_mux);
}

void report_previous() {
  const esp_reset_reason_t r = esp_reset_reason();
  const bool kept = r != ESP_RST_POWERON && r != ESP_RST_DEEPSLEEP &&
                    tail_ring::valid(s_store);
  // Copie hors LP avant de remettre à zéro : les lignes qu'on va journaliser
  // repasseront par capture().
  char *copy = nullptr;
  size_t n = 0;
  if (kept) {
    copy = static_cast<char *>(heap_caps_malloc(kBytes, MALLOC_CAP_SPIRAM));
    if (copy != nullptr) {
      n = tail_ring::copy_out(s_store, copy, kBytes);
    }
  }
  tail_ring::reset(s_store);
  s_armed.store(true, std::memory_order_release);

  if (!kept) {
    return;
  }
  if (copy == nullptr) {
    ESP_LOGE(TAG, "dernières lignes avant le reset perdues (PSRAM)");
    return;
  }
  ESP_LOGW(TAG, "---- dernières lignes avant le reset (%u octets) ----",
           static_cast<unsigned>(n));
  // La première ligne est souvent coupée par le tour du ring : on la garde,
  // elle reste lisible.
  size_t i = 0;
  while (i < n) {
    size_t j = i;
    while (j < n && copy[j] != '\n') {
      j++;
    }
    size_t k = j;
    while (k > i && (copy[k - 1] == '\r' || copy[k - 1] == ' ')) {
      k--;
    }
    if (k > i) {
      ESP_LOGW(TAG, "> %.*s", static_cast<int>(k - i), copy + i);
    }
    i = j + 1;
  }
  ESP_LOGW(TAG, "---- fin ----");
  heap_caps_free(copy);
}

} // namespace last_words
