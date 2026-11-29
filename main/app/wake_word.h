#pragma once

// Wake word détecté sur la tablette : modèle microWakeWord (streaming) exécuté
// par TFLite Micro, features du microfrontend TFLM. Remplace l'openWakeWord de
// HA, qui ratait la voix de l'utilisateur avec la TV (mesures 2026-11-29,
// docs/superpowers/specs/2026-11-29-on-device-wake-word-design.md) ; et le
// micro ne part plus vers HA qu'après le mot.
//
// Modèle : /sdcard/wakeword/model.tflite + model.json s'ils sont présents et
// valides, sinon « alexa » intégré au firmware. Une seule tâche appelante (la
// tâche micro de l'assistant vocal) : aucun verrou.

#include <cstddef>
#include <cstdint>

namespace wake_word {

// Charge le modèle et alloue l'interpréteur. Une fois au boot, après le
// montage de la carte SD. false = pas de détection locale (l'assistant garde
// alors le wake word de HA).
bool init();

[[nodiscard]] bool ready();

// Mot du modèle chargé (« Alexa »), envoyé à HA comme wake_word_phrase.
[[nodiscard]] const char *phrase();

// Oublie l'audio passé (features, état interne du modèle, fenêtre) : à chaque
// reprise de l'écoute, pour qu'un reste du mot précédent ne redéclenche pas.
void reset();

// 16 kHz mono. true = mot détecté dans ces échantillons.
bool process(const int16_t *pcm, size_t n);

// Moyenne de fenêtre de la dernière inférence (0 tant que la fenêtre n'est
// pas pleine) : diagnostic (app/ww_capture).
[[nodiscard]] float score();

struct Stats {
  float best;          // meilleure moyenne de fenêtre depuis le dernier relevé
  uint32_t inferences; // nombre d'inférences
  uint32_t avg_us;
  uint32_t max_us;
};
// Relevé périodique (log 30 s), remis à zéro à chaque appel.
Stats take_stats();

} // namespace wake_word
