#pragma once

#include <cstddef>
#include <cstdint>

// Humeurs du compagnon virtuel : ids, lecture de la valeur poussée par HA et
// copie des textes. PUR (aucun header ESP-IDF), testable sur PC. Les ids sont
// la même liste, dans le même ordre, que tools/pet_gen/src/moods.js : l'index
// sert de clé partout (nom du fichier .anim, choix de l'animation).
namespace pet_mood {

inline constexpr uint8_t kCount = 40;
inline constexpr uint8_t kContent = 39;

extern const char *const kIds[kCount];

// Inconnu, nullptr, "", "unknown", "unavailable" -> kContent.
[[nodiscard]] uint8_t parse(const char *ha_state);

// Copie `in` dans out[cap] en coupant sur une frontière de caractère UTF-8.
void copy_utf8(const char *in, char *out, size_t cap);

// Valeur d'attribut `message`/`reason` : comme copy_utf8, mais "None" (ce que
// HA envoie pour un attribut absent) donne "", et … ’ ‘ “ ” deviennent leur
// équivalent ASCII (absents des polices).
void copy_attr(const char *in, char *out, size_t cap);

// Quelle valeur surveillée un état poussé représente. kOther : autre entité
// (HA continue d'envoyer l'ancien id tant qu'il ne s'est pas reconnecté) ou
// attribut non surveillé.
enum class Field : uint8_t { kState, kMessage, kReason, kOther };
[[nodiscard]] Field classify(const char *watched_id, const char *entity_id, const char *attribute);

} // namespace pet_mood
