#pragma once

namespace ui_pet {

/* Crée l'écran du compagnon virtuel (personnage animé, heure, date, bulle).
 * À appeler depuis ui::create_screens — mutex LVGL déjà tenu. Rien n'est
 * alloué ni animé tant que l'écran n'est pas chargé. */
void create_screen();

/* Charge l'écran. Depuis un callback d'événement LVGL ou lv_async_call (mutex
 * déjà tenu). */
void open_screen_from_event();

/* Cet écran est-il l'écran chargé ? Mutex LVGL tenu par l'appelant. */
[[nodiscard]] bool is_active();

} // namespace ui_pet
