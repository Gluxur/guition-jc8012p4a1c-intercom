#include "app/pet_demo.h"

#include <gtest/gtest.h>

#include <set>
#include <utility>

// Démo de la page animal : chaque couple (animal, humeur) une fois par tour,
// jamais deux fois le même animal d'affilée, y compris d'un tour à l'autre.

namespace {

using Pick = std::pair<uint8_t, uint8_t>;

Pick next(pet_demo::Deck &d) {
  Pick p{};
  EXPECT_TRUE(d.next(&p.first, &p.second));
  return p;
}

TEST(PetDemo, EveryPairOncePerRound) {
  for (uint32_t seed : {1u, 42u, 0xDEADBEEFu}) {
    pet_demo::Deck d;
    d.reset(10, seed);
    std::set<Pick> seen;
    for (int i = 0; i < 10 * pet_demo::kMoods; ++i) {
      const Pick p = next(d);
      EXPECT_LT(p.first, 10);
      EXPECT_LT(p.second, pet_demo::kMoods);
      EXPECT_TRUE(seen.insert(p).second) << "doublon au tirage " << i;
    }
    EXPECT_EQ(400u, seen.size());
  }
}

TEST(PetDemo, NeverSamePetTwiceInARow) {
  for (uint32_t seed = 1; seed < 50; ++seed) {
   for (size_t n : {2u, 3u, 10u}) {
    pet_demo::Deck d;
    d.reset(n, seed);
    Pick prev = next(d);
    // Trois tours : couvre les jonctions entre deux mélanges.
    for (size_t i = 1; i < 3 * n * pet_demo::kMoods; ++i) {
      const Pick p = next(d);
      ASSERT_NE(prev.first, p.first) << "graine " << seed << ", " << n << " animaux, tirage " << i;
      prev = p;
    }
   }
  }
}

TEST(PetDemo, SinglePetCyclesItsMoods) {
  pet_demo::Deck d;
  d.reset(1, 7);
  std::set<uint8_t> moods;
  for (int i = 0; i < pet_demo::kMoods; ++i) {
    const Pick p = next(d);
    EXPECT_EQ(0, p.first);
    moods.insert(p.second);
  }
  EXPECT_EQ(static_cast<size_t>(pet_demo::kMoods), moods.size());
}

TEST(PetDemo, SeedChangesTheOrder) {
  pet_demo::Deck a, b;
  a.reset(10, 1);
  b.reset(10, 2);
  int same = 0;
  for (int i = 0; i < 40; ++i) {
    same += next(a) == next(b);
  }
  EXPECT_LT(same, 40);
}

TEST(PetDemo, EmptyOrTooManyPets) {
  pet_demo::Deck d;
  uint8_t pet = 0, mood = 0;
  EXPECT_FALSE(d.next(&pet, &mood)); // jamais initialisé
  d.reset(0, 1);
  EXPECT_FALSE(d.next(&pet, &mood));
  d.reset(pet_demo::kMaxPets + 1, 1);
  EXPECT_FALSE(d.next(&pet, &mood));
}

} // namespace
