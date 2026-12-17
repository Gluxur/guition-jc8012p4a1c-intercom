#include "app/pet_pack_parse.h"

#include <gtest/gtest.h>

#include <cstring>
#include <string>

namespace {

const char kGood[] = R"({"id":"bloup","name":{"fr":"Bloup","en":"Bloop"},"version":1,"size":640,"fps":15,"bg":"#1b2130"})";

bool run(const std::string &j, bool fr, pet_pack_parse::Meta *m) {
  return pet_pack_parse::meta(j.data(), j.size(), fr, m);
}

TEST(PetPackParse, ValidFrench) {
  pet_pack_parse::Meta m{};
  ASSERT_TRUE(run(kGood, true, &m));
  EXPECT_STREQ(m.name, "Bloup");
  EXPECT_EQ(m.bg_rgb, 0x1b2130u);
  EXPECT_EQ(m.size, 640);
  EXPECT_EQ(m.fps, 15);
}

TEST(PetPackParse, EnglishName) {
  pet_pack_parse::Meta m{};
  ASSERT_TRUE(run(kGood, false, &m));
  EXPECT_STREQ(m.name, "Bloop");
}

TEST(PetPackParse, MissingBg) {
  pet_pack_parse::Meta m{};
  EXPECT_FALSE(run(R"({"name":{"fr":"B","en":"B"},"size":640,"fps":15})", true, &m));
}

TEST(PetPackParse, WrongSize) {
  pet_pack_parse::Meta m{};
  EXPECT_FALSE(run(R"({"name":{"fr":"B","en":"B"},"size":480,"fps":15,"bg":"#000000"})", true, &m));
}

TEST(PetPackParse, WrongFps) {
  pet_pack_parse::Meta m{};
  EXPECT_FALSE(run(R"({"name":{"fr":"B","en":"B"},"size":640,"fps":30,"bg":"#000000"})", true, &m));
}

TEST(PetPackParse, BadBg) {
  pet_pack_parse::Meta m{};
  EXPECT_FALSE(run(R"({"name":{"fr":"B","en":"B"},"size":640,"fps":15,"bg":"red"})", true, &m));
  EXPECT_FALSE(run(R"({"name":{"fr":"B","en":"B"},"size":640,"fps":15,"bg":"#12345"})", true, &m));
  EXPECT_FALSE(run(R"({"name":{"fr":"B","en":"B"},"size":640,"fps":15,"bg":"#12345g"})", true, &m));
}

TEST(PetPackParse, Truncated) {
  pet_pack_parse::Meta m{};
  const std::string j(kGood);
  EXPECT_FALSE(run(j.substr(0, j.size() / 2), true, &m));
  EXPECT_FALSE(pet_pack_parse::meta(nullptr, 0, true, &m));
  EXPECT_FALSE(pet_pack_parse::meta(kGood, 0, true, &m));
}

TEST(PetPackParse, LongNameTruncatedOnCharBoundary) {
  pet_pack_parse::Meta m{};
  std::string n;
  for (int i = 0; i < 40; ++i) n += "é"; // 80 octets
  const std::string j = "{\"name\":{\"fr\":\"" + n + "\",\"en\":\"x\"},\"size\":640,\"fps\":15,\"bg\":\"#000000\"}";
  ASSERT_TRUE(run(j, true, &m));
  const size_t l = strlen(m.name);
  EXPECT_LT(l, sizeof m.name);
  EXPECT_EQ(l % 2, 0u); // jamais au milieu d'un "é"
}

} // namespace
