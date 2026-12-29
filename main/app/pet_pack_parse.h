#pragma once

#include <cstddef>
#include <cstdint>

// Lecture PURE de pet.json (écrit par tools/pet_gen/build.js). Aucun accès
// disque : le fichier vient de la carte SD, donc non fiable, et la fonction
// est testée sur PC.
namespace pet_pack_parse {

struct Meta {
  char name[48];
  uint32_t bg_rgb;
  uint16_t size;
  uint16_t fps;
};

// `fr` choisit name.fr, sinon name.en. False sur champ manquant, size != 640,
// fps != 15 ou bg qui n'est pas "#RRGGBB". Le nom est tronqué sur une limite
// de caractère UTF-8, jamais au milieu d'une séquence.
[[nodiscard]] bool meta(const char *json, size_t len, bool fr, Meta *out);

} // namespace pet_pack_parse
