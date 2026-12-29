#include "pet_demo.h"

namespace pet_demo {

namespace {

constexpr uint64_t kAllMoods = (uint64_t{1} << kMoods) - 1;

} // namespace

void Deck::reset(size_t n_pets, uint32_t seed) {
  n_pets_ = (n_pets > static_cast<size_t>(kMaxPets)) ? 0 : n_pets;
  for (size_t p = 0; p < static_cast<size_t>(kMaxPets); ++p) {
    left_[p] = p < n_pets_ ? kAllMoods : 0;
  }
  last_pet_ = -1;
  state_ = seed ? seed : 1; // xorshift reste bloqué à 0
}

// xorshift32 : suffisant pour mélanger, et reproductible dans les tests.
uint32_t Deck::rand() {
  state_ ^= state_ << 13;
  state_ ^= state_ >> 17;
  state_ ^= state_ << 5;
  return state_;
}

int Deck::count(size_t pet) const { return __builtin_popcountll(left_[pet]); }

bool Deck::next(uint8_t *pet, uint8_t *mood) {
  if (n_pets_ == 0 || pet == nullptr || mood == nullptr) {
    return false;
  }
  int remaining = 0;
  for (size_t p = 0; p < n_pets_; ++p) {
    remaining += count(p);
  }
  if (remaining == 0) {
    for (size_t p = 0; p < n_pets_; ++p) {
      left_[p] = kAllMoods;
    }
    remaining = static_cast<int>(n_pets_) * kMoods;
  }

  // Un seul animal : la contrainte « pas deux fois de suite » est impossible.
  const int banned = n_pets_ > 1 ? last_pet_ : -1;

  // Tirage d'une carte au hasard parmi celles des autres animaux (donc pondéré
  // par ce qu'il leur reste). Sauf si un animal garde plus de la moitié des
  // cartes : il faut le servir maintenant, sinon la fin du tour n'aurait plus
  // que lui et il passerait deux fois de suite.
  size_t chosen = n_pets_;
  for (size_t p = 0; p < n_pets_; ++p) {
    if (static_cast<int>(p) != banned && count(p) * 2 > remaining) {
      chosen = p;
    }
  }
  if (chosen == n_pets_) {
    int pool = remaining - (banned >= 0 ? count(static_cast<size_t>(banned)) : 0);
    if (pool <= 0) {
      // Il ne reste que l'animal montré à l'instant (ne peut arriver qu'en fin
      // de tour) : on le sert plutôt que de bloquer.
      chosen = static_cast<size_t>(banned);
    } else {
      int r = static_cast<int>(rand() % static_cast<uint32_t>(pool));
      for (size_t p = 0; p < n_pets_; ++p) {
        if (static_cast<int>(p) == banned) {
          continue;
        }
        if (r < count(p)) {
          chosen = p;
          break;
        }
        r -= count(p);
      }
    }
  }

  // Humeur au hasard parmi celles qu'il reste à cet animal.
  int k = static_cast<int>(rand() % static_cast<uint32_t>(count(chosen)));
  uint64_t bits = left_[chosen];
  int m = 0;
  for (; m < kMoods; ++m) {
    if (bits & (uint64_t{1} << m)) {
      if (k == 0) {
        break;
      }
      --k;
    }
  }
  left_[chosen] &= ~(uint64_t{1} << m);
  last_pet_ = static_cast<int>(chosen);
  *pet = static_cast<uint8_t>(chosen);
  *mood = static_cast<uint8_t>(m);
  return true;
}

} // namespace pet_demo
