#pragma once

// Assistant vocal : la tablette est un satellite Assist de Home Assistant.
// Le micro part en continu (16 kHz) vers HA, qui fait le wake word
// (openWakeWord), la transcription et l'intention ; la tablette n'affiche que
// le retour. Coupé pendant toute sonnerie, tout appel, toute session caméra et
// toute OTA, et tant que le réglage est éteint (défaut).

#include <cstddef>
#include <cstdint>

#include "app/voice_assist_logic.h"

namespace esphome_api {
struct VoiceHooks;
}

namespace voice_assist {

// Crée la file d'événements et la tâche micro. AVANT ha_api::init : HA peut
// s'abonner dès sa première connexion, et les hooks postent dans la file.
bool init();

// Hooks à brancher dans esphome_api::Config::voice.
[[nodiscard]] const esphome_api::VoiceHooks *hooks();

// Le son de la pièce part réellement vers HA (témoin micro de la barre d'état).
[[nodiscard]] bool streaming();

// Dernier retour à afficher : copie le texte (NUL-terminé) et rend son
// numéro de séquence, qui change à chaque nouveau retour. Toute tâche.
voice_logic::Fb feedback(char *text, size_t cap, uint32_t *seq);

} // namespace voice_assist
