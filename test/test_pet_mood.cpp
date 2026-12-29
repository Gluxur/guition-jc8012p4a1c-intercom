#include "app/pet_mood.h"

#include <gtest/gtest.h>

#include <cstring>
#include <set>
#include <string>

// Humeurs du compagnon : la liste est recopiée à la main depuis
// tools/pet_gen/src/moods.js, pas lue depuis le module testé.

namespace {

const char *const kExpected[40] = {
    "shiver",   "sick",      "panic",    "tired",   "impatient", "dance",     "soaked",   "sweaty",
    "snack",    "out_of_breath", "popcorn", "homesick", "swimsuit", "penguin", "nauseous", "worried",
    "curious",  "excited",   "sad",      "shush",   "building",  "lost",      "umbrella", "beanie",
    "sunglasses", "windswept", "hiding", "sunset",  "asleep",    "yawn",      "coffee",   "santa",
    "pumpkin",  "party",     "new_year", "prankster", "lazy",    "hello",     "bored",    "content"};

} // namespace

TEST(PetMood, IdsMatchGlobalList) {
  ASSERT_EQ(pet_mood::kCount, 40);
  std::set<std::string> seen;
  for (int i = 0; i < 40; i++) {
    EXPECT_STREQ(pet_mood::kIds[i], kExpected[i]) << i;
    seen.insert(pet_mood::kIds[i]);
  }
  EXPECT_EQ(seen.size(), 40u);
  EXPECT_EQ(pet_mood::kContent, 39);
}

TEST(PetMood, ParseKnownAndFallback) {
  EXPECT_EQ(pet_mood::parse("shiver"), 0);
  EXPECT_EQ(pet_mood::parse("content"), 39);
  EXPECT_EQ(pet_mood::parse("lazy"), 36);
  EXPECT_EQ(pet_mood::parse("Shiver"), 39);
  EXPECT_EQ(pet_mood::parse("unavailable"), 39);
  EXPECT_EQ(pet_mood::parse("unknown"), 39);
  EXPECT_EQ(pet_mood::parse(""), 39);
  EXPECT_EQ(pet_mood::parse(nullptr), 39);
}

TEST(PetMood, CopyUtf8CutsOnCharBoundary) {
  char out[12];
  // « … » fait 3 octets : 10 + 3 > 11 utiles, il est retiré en entier.
  pet_mood::copy_utf8("J'ai froid\xE2\x80\xA6", out, 12);
  EXPECT_STREQ(out, "J'ai froid");
  // Coupe pile entre deux caractères : aucun octet de continuation orphelin.
  char small[4];
  pet_mood::copy_utf8("a\xC3\xA9\xC3\xA9", small, 4);
  EXPECT_STREQ(small, "a\xC3\xA9");
  char tiny[1] = {'x'};
  pet_mood::copy_utf8("abc", tiny, 1);
  EXPECT_STREQ(tiny, "");
  char fits[8];
  pet_mood::copy_utf8("abc", fits, 8);
  EXPECT_STREQ(fits, "abc");
  pet_mood::copy_utf8(nullptr, fits, 8);
  EXPECT_STREQ(fits, "");
}

// Attribut absent : HA envoie la chaîne "None" (repr Python), vu sur la
// tablette le 2026-12-17 (« None » dans la bulle). Il vaut une valeur vide.
TEST(PetMood, AbsentAttributeIsEmpty) {
  char out[16] = {'x'};
  pet_mood::copy_attr("None", out, sizeof out);
  EXPECT_STREQ(out, "");
  pet_mood::copy_attr(nullptr, out, sizeof out);
  EXPECT_STREQ(out, "");
  pet_mood::copy_attr("garage ouvert", out, sizeof out);
  EXPECT_STREQ(out, "garage ouvert");
  // Seulement la valeur exacte : un texte qui commence par None reste.
  pet_mood::copy_attr("None !", out, sizeof out);
  EXPECT_STREQ(out, "None !");
}

// Les polices montserrat_fr n'ont ni U+2026 ni les guillemets/apostrophes
// typographiques : sans conversion la bulle affiche une case vide.
TEST(PetMood, AttributeTypographyMapsToFontGlyphs) {
  char out[32];
  pet_mood::copy_attr("J\xE2\x80\x99" "ai froid\xE2\x80\xA6", out, sizeof out);
  EXPECT_STREQ(out, "J'ai froid...");
  pet_mood::copy_attr("\xE2\x80\x9C" "hey\xE2\x80\x9D \xE2\x80\x98" "a\xE2\x80\x99", out, sizeof out);
  EXPECT_STREQ(out, "\"hey\" 'a'");
  // Accents (dans la police) intacts.
  pet_mood::copy_attr("\xC3\xA9t\xC3\xA9", out, sizeof out);
  EXPECT_STREQ(out, "\xC3\xA9t\xC3\xA9");
}

TEST(PetMood, AttributeCutKeepsWholeCharacters) {
  // "..." ne rentre pas en entier : rien de la suite, pas de demi-remplacement.
  char out[6];
  pet_mood::copy_attr("ab\xE2\x80\xA6", out, sizeof out);
  EXPECT_STREQ(out, "ab...");
  char small[5];
  pet_mood::copy_attr("ab\xE2\x80\xA6", small, sizeof small);
  EXPECT_STREQ(small, "ab");
  pet_mood::copy_attr("a\xC3\xA9\xC3\xA9", small, sizeof small);
  EXPECT_STREQ(small, "a\xC3\xA9");
  // Séquence coupée en fin de chaîne (valeur HA tronquée en amont) : jetée.
  pet_mood::copy_attr("ab\xE2\x80", out, sizeof out);
  EXPECT_STREQ(out, "ab");
}

TEST(PetMood, ClassifyIgnoresOtherEntity) {
  using F = pet_mood::Field;
  EXPECT_EQ(pet_mood::classify("sensor.pet_mood", "sensor.pet_mood", ""), F::kState);
  EXPECT_EQ(pet_mood::classify("sensor.pet_mood", "sensor.pet_mood", nullptr), F::kState);
  EXPECT_EQ(pet_mood::classify("sensor.pet_mood", "sensor.pet_mood", "message"), F::kMessage);
  EXPECT_EQ(pet_mood::classify("sensor.pet_mood", "sensor.pet_mood", "reason"), F::kReason);
  EXPECT_EQ(pet_mood::classify("sensor.pet_mood", "sensor.pet_mood", "icon"), F::kOther);
  EXPECT_EQ(pet_mood::classify("sensor.pet_mood", "sensor.old", ""), F::kOther);
  EXPECT_EQ(pet_mood::classify("sensor.pet_mood", "sensor.old", "message"), F::kOther);
  EXPECT_EQ(pet_mood::classify("", "", ""), F::kOther);
  EXPECT_EQ(pet_mood::classify(nullptr, "x", ""), F::kOther);
}
