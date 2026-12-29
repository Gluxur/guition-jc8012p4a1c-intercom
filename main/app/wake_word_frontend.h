#pragma once

#include "frontend.h"
#include "frontend_util.h"

// Réglage du microfrontend TFLM pour les modèles microWakeWord. Les valeurs
// par défaut de la bibliothèque (25 ms, 32 canaux, PCAN coupé) ne sont PAS
// celles de l'entraînement : avec elles le modèle ne reconnaît plus rien, sans
// erreur. Réglage vérifié bit à bit contre pymicro-features
// (test/test_wake_word_frontend.cpp).
namespace ww_frontend {

// Feature flottante vue à l'entraînement = valeur uint16 du frontend × ceci.
inline constexpr float kFeatureScale = 0.0390625f;

void fill_config(FrontendConfig *c);

} // namespace ww_frontend
