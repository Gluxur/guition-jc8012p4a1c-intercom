#include "sys/panic_note.h"

#include <cstdint>
#include <cstring>

#include "esp_attr.h"
#include "esp_log.h"
#include "esp_private/panic_internal.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "riscv/rvruntime-frames.h"

namespace panic_note {
namespace {

constexpr char TAG[] = "panic";
constexpr uint32_t kMagic = 0x9A1C0DE5;

struct Note {
  uint32_t magic;
  int32_t core;
  int32_t exception; // panic_exception_t
  uint32_t mepc, ra, sp, mcause, mtval;
  char reason[48];
  char description[48];
  char abort[112];
  char task[16];
};

RTC_NOINIT_ATTR Note s_note;

// Contexte de panic : pas de libc qui pourrait verrouiller, copie à la main.
void copy(char *dst, size_t cap, const char *src) {
  size_t i = 0;
  if (src != nullptr) {
    for (; i + 1 < cap && src[i] != '\0'; i++) {
      dst[i] = src[i];
    }
  }
  dst[i] = '\0';
}

} // namespace

void report_previous() {
  if (s_note.magic != kMagic) {
    return;
  }
  s_note.magic = 0;
  // Bornes forcées : la mémoire a pu être écrite à moitié.
  s_note.reason[sizeof s_note.reason - 1] = '\0';
  s_note.description[sizeof s_note.description - 1] = '\0';
  s_note.abort[sizeof s_note.abort - 1] = '\0';
  s_note.task[sizeof s_note.task - 1] = '\0';
  ESP_LOGE(TAG, "panic précédent : cœur %ld, tâche \"%s\", %s (%s)",
           static_cast<long>(s_note.core), s_note.task, s_note.reason,
           s_note.description);
  if (s_note.abort[0] != '\0') {
    ESP_LOGE(TAG, "  abort : %s", s_note.abort);
  }
  // À décoder avec l'ELF de la release : riscv32-esp-elf-addr2line -e <elf>.
  ESP_LOGE(TAG, "  MEPC=0x%08lx RA=0x%08lx SP=0x%08lx MCAUSE=0x%08lx MTVAL=0x%08lx",
           static_cast<unsigned long>(s_note.mepc),
           static_cast<unsigned long>(s_note.ra),
           static_cast<unsigned long>(s_note.sp),
           static_cast<unsigned long>(s_note.mcause),
           static_cast<unsigned long>(s_note.mtval));
}

} // namespace panic_note

// esp_system/panic.c (C) : message d'abort()/assert, nullptr sinon.
extern "C" char *g_panic_abort_details;
extern "C" void __real_esp_panic_handler(panic_info_t *info);

extern "C" void __wrap_esp_panic_handler(panic_info_t *info) {
  using panic_note::s_note;
  if (info != nullptr) {
    s_note.core = info->core;
    s_note.exception = static_cast<int32_t>(info->exception);
    panic_note::copy(s_note.reason, sizeof s_note.reason, info->reason);
    panic_note::copy(s_note.description, sizeof s_note.description,
                     info->description);
    panic_note::copy(s_note.abort, sizeof s_note.abort, g_panic_abort_details);
    const RvExcFrame *f = static_cast<const RvExcFrame *>(info->frame);
    s_note.mepc = f != nullptr ? f->mepc : reinterpret_cast<uintptr_t>(info->addr);
    s_note.ra = f != nullptr ? f->ra : 0;
    s_note.sp = f != nullptr ? f->sp : 0;
    s_note.mcause = f != nullptr ? f->mcause : 0;
    s_note.mtval = f != nullptr ? f->mtval : 0;
    TaskHandle_t t = xTaskGetCurrentTaskHandleForCore(info->core);
    panic_note::copy(s_note.task, sizeof s_note.task,
                     t != nullptr ? pcTaskGetName(t) : "?");
    s_note.magic = panic_note::kMagic;
  }
  __real_esp_panic_handler(info);
}
