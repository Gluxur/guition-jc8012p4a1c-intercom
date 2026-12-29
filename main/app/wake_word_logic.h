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
