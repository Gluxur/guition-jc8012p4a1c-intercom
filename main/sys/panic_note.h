#pragma once

// Cause d'un panic, gardée en mémoire LP (RTC_NOINIT) et journalisée au boot
// suivant. Le gestionnaire de panic d'ESP-IDF n'écrit que sur l'UART : sur
// une tablette sans câble, un reset=PANIC ou un watchdog d'interruption ne
// laissait aucune cause (beta.9, 2026-11-29 : deux resets inexpliqués).
// Capturé en enveloppant esp_panic_handler à l'édition de liens
// (-Wl,--wrap, main/CMakeLists.txt), avant le gestionnaire d'origine.
namespace panic_note {

// Une fois au boot, après sd_log::start() : journalise la cause laissée par
// le démarrage précédent, s'il y en a une, puis l'efface.
void report_previous();

} // namespace panic_note
