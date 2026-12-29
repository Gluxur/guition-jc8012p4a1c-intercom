#pragma once

#include <cstddef>
#include <cstdint>

// Décodage PUR du conteneur .anim du compagnon virtuel (cf. tools/pet_gen/src/
// anim_format.js). Aucun accès disque ni header ESP-IDF : testable sur PC.
// Le fichier vient de la carte SD, donc non fiable : tout est borné par `len`.
namespace pet_anim {

struct Info {
  uint16_t width, height, fps, frame_count;
};

// Valide l'en-tête et toute la table d'offsets par rapport à `len`.
[[nodiscard]] bool parse(const uint8_t *data, size_t len, Info *out);

// Image i d'un tampon déjà validé par parse() ; false si i >= frame_count.
[[nodiscard]] bool frame(const uint8_t *data, size_t len, uint16_t i, const uint8_t **jpeg, size_t *jpeg_len);

} // namespace pet_anim
