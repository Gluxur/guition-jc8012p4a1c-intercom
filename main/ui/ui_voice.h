#pragma once

// Retour visuel de l'assistant vocal : bandeau en bas de l'écran (calque
// supérieur, au-dessus de toutes les pages) et témoin micro de la barre
// d'état. Toutes les fonctions : tâche LVGL ou LvglLock tenu.

#include "lvgl.h"

namespace ui_voice {

// Crée le bandeau et son timer de 200 ms. Une fois, avec les écrans.
void create_overlay();

// Témoin micro à côté des indicateurs Wi-Fi / HA, caché par défaut.
lv_obj_t *create_indicator(lv_obj_t *parent);

// Montre le témoin tant que le son part réellement vers HA. `shown` : état
// déjà peint (-1 = jamais), pour ne réécrire que sur changement — même règle
// que les indicateurs de lien (une invalidation = un rendu + une rotation PPA).
void sync_indicator(lv_obj_t *indicator, int *shown);

} // namespace ui_voice
