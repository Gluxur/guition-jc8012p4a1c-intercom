#pragma once

// Décision pure du wake word local (microWakeWord) : quantification des
// features, fenêtre glissante des probabilités, lecture du manifeste JSON du
// modèle. Sans ESP-IDF : testée sur host (test/test_wake_word_logic.cpp).

#include <cstddef>
#include <cstdint>

namespace ww_logic {

// Feature uint16 du frontend -> entrée int8 du modèle, avec les paramètres de
// quantification du tenseur d'entrée (q = x / scale + zp, x = feature × 0,0390625).
int8_t quantize(uint16_t feature, float scale, int32_t zero_point);

// Sortie uint8 du modèle -> probabilité.
float dequantize(uint8_t q, float scale, int32_t zero_point);

// Moyenne des `window` dernières probabilités comparée au seuil, comme
// microWakeWord. Après une détection la fenêtre repart vide : la fin du même
// mot ne redéclenche pas.
class Detector {
public:
  static constexpr uint8_t kMaxWindow = 50;

  Detector(float cutoff, uint8_t window);
  // true = mot détecté.
  bool push(float p);
  void reset();
  // Moyenne de la fenêtre au dernier push (0 tant qu'elle n'est pas pleine).
  [[nodiscard]] float last_mean() const { return last_mean_; }

private:
  float cutoff_;
  uint8_t window_;
  float probs_[kMaxWindow] = {};
  uint8_t count_ = 0;
  uint8_t next_ = 0;
  float last_mean_ = 0.0f;
};

// Gain automatique du micro avant le modèle (pas de l'audio envoyé à HA, que
// HA traite lui-même). Le micro brut est ~20 dB sous les enregistrements sur
// lesquels le modèle a été validé ; un gain fixe sature la parole proche et
// fait chuter les scores. Par trame : crête mesurée AVANT le gain, enveloppe à
// attaque immédiate et relâchement lent, gain qui descend tout de suite et
// remonte de 0,5 dB par trame, borné à [1, 20]. Réglage simulé sur les
// enregistrements (scores 0,93-0,99 à -20/-30 dB, 0 fausse alerte sur 28 min).
class Agc {
public:
  static constexpr float kTarget = 16383.0f; // moitié de la pleine échelle
  static constexpr float kMaxGain = 20.0f;
  // Par trame de 32 ms : ~2 s pour perdre 10 dB d'enveloppe.
  static constexpr float kRelease = 0.985f;
  static constexpr float kRiseDb = 0.5f;

  // En place.
  void process(int16_t *pcm, size_t n);

private:
  float env_ = 0.0f;
  float gain_ = 1.0f;
};

struct Manifest {
  char wake_word[32];
  float cutoff;
  uint8_t window;
  uint8_t step_ms;
  uint32_t arena;
};

// Manifeste microWakeWord v2. false si une valeur manque ou sort des bornes
// que ce firmware sait servir (pas de features de 10 ms uniquement).
bool parse_manifest(const char *json, size_t len, Manifest *out);

} // namespace ww_logic
