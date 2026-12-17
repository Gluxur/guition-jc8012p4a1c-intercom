#pragma once

#include <cstddef>
#include <cstdint>

// Démo de la page animal : ordre de passage des couples (animal, humeur).
// PUR (aucun header ESP-IDF), testable sur PC.
namespace pet_demo {

inline constexpr int kMoods = 40;   // = pet_mood::kCount
inline constexpr int kMaxPets = 16; // = pet_pack::kMaxPets

// Tirage de tous les couples : chacun sort une fois par tour, dans un ordre
// aléatoire, jamais le même animal deux fois de suite (on veut voir défiler
// les personnages), puis un nouveau tour commence.
class Deck {
public:
  // n_pets = 0 ou > kMaxPets : next() rendra false.
  void reset(size_t n_pets, uint32_t seed);
  [[nodiscard]] bool next(uint8_t *pet, uint8_t *mood);

private:
  uint32_t rand();
  [[nodiscard]] int count(size_t pet) const;

  // Humeurs pas encore montrées dans ce tour, un bit par humeur.
  uint64_t left_[kMaxPets] = {};
  size_t n_pets_ = 0;
  int last_pet_ = -1;
  uint32_t state_ = 1;
};

} // namespace pet_demo
