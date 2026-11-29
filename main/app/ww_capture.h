#pragma once

// Diagnostic du wake word local : quand le score monte (>= 0,4) ou qu'on
// parle près de la tablette, garde le son BRUT du micro autour (2 s avant,
// 1 s après) et l'écrit sur la carte SD,
// /sdcard/wakeword/cap_<n>_<score>[_niv].raw (16 kHz s16le mono ; _niv =
// déclenché par le niveau). Rejoué hors ligne avec le modèle de référence (pymicro-wakeword), il
// dit si le son est en cause ou le calcul sur la tablette (2026-11-29 : scores
// plafonnés à 0,57-0,70 sur la tablette, 0,94-0,99 sur PC).
//
// feed() depuis la tâche micro uniquement : copie mémoire, jamais d'I/O SD ;
// l'écriture se fait dans une tâche à elle.

#include <cstddef>
#include <cstdint>

namespace ww_capture {

bool init();

// `score` : moyenne de fenêtre du modèle après ces échantillons.
void feed(const int16_t *pcm, size_t n, float score);

} // namespace ww_capture
