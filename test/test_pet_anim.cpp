#include "app/pet_anim.h"

#include <gtest/gtest.h>

#include <cstdint>
#include <vector>

// Parseur .anim. Les octets sont écrits à la main (même disposition que le
// générateur Node tools/pet_gen), pas produits par le parseur lui-même.

namespace {

// 640x640, 15 fps, 2 images : {FF D8 AA} à l'offset 0x20, {FF D8} à 0x23.
std::vector<uint8_t> two_frames() {
  return {0x50, 0x45, 0x54, 0x41, 0x01, 0x00, 0x00, 0x00, 0x80, 0x02, 0x80, 0x02, 0x0f, 0x00, 0x02, 0x00,
          0x20, 0x00, 0x00, 0x00, 0x03, 0x00, 0x00, 0x00,
          0x23, 0x00, 0x00, 0x00, 0x02, 0x00, 0x00, 0x00,
          0xff, 0xd8, 0xaa, 0xff, 0xd8};
}

bool parse(const std::vector<uint8_t> &b, pet_anim::Info *i = nullptr) {
  pet_anim::Info tmp{};
  return pet_anim::parse(b.data(), b.size(), i ? i : &tmp);
}

TEST(PetAnim, ParsesTwoFrames) {
  auto b = two_frames();
  ASSERT_EQ(37u, b.size());
  pet_anim::Info info{};
  ASSERT_TRUE(parse(b, &info));
  EXPECT_EQ(640, info.width);
  EXPECT_EQ(640, info.height);
  EXPECT_EQ(15, info.fps);
  EXPECT_EQ(2, info.frame_count);
  const uint8_t *j = nullptr;
  size_t n = 0;
  ASSERT_TRUE(pet_anim::frame(b.data(), b.size(), 1, &j, &n));
  EXPECT_EQ(b.data() + 0x23, j);
  ASSERT_EQ(2u, n);
  EXPECT_EQ(0xff, j[0]);
  EXPECT_EQ(0xd8, j[1]);
  ASSERT_TRUE(pet_anim::frame(b.data(), b.size(), 0, &j, &n));
  EXPECT_EQ(3u, n);
}

TEST(PetAnim, RejectsBadMagic) {
  auto b = two_frames();
  b[0] = 'X';
  EXPECT_FALSE(parse(b));
}

TEST(PetAnim, RejectsVersion2) {
  auto b = two_frames();
  b[4] = 2;
  EXPECT_FALSE(parse(b));
}

TEST(PetAnim, RejectsZeroFrames) {
  auto b = two_frames();
  b[14] = 0;
  EXPECT_FALSE(parse(b));
}

TEST(PetAnim, RejectsTableBeyondEnd) {
  auto b = two_frames();
  b[14] = 5; // 16 + 5*8 = 56 > 37
  EXPECT_FALSE(parse(b));
}

TEST(PetAnim, RejectsFrameBeyondEnd) {
  auto b = two_frames();
  b[28] = 3; // image 1 : offset 0x23 + 3 = len + 1
  EXPECT_FALSE(parse(b));
}

TEST(PetAnim, RejectsOffsetInsideHeader) {
  auto b = two_frames();
  b[16] = 4;
  EXPECT_FALSE(parse(b));
}

TEST(PetAnim, RejectsSizeNotMultipleOf16) {
  auto b = two_frames();
  b[8] = 0x76; // 630
  EXPECT_FALSE(parse(b));
}

TEST(PetAnim, RejectsTruncatedHeaderAndNull) {
  auto b = two_frames();
  pet_anim::Info i{};
  EXPECT_FALSE(pet_anim::parse(b.data(), 15, &i));
  EXPECT_FALSE(pet_anim::parse(nullptr, 37, &i));
}

TEST(PetAnim, FrameIndexOutOfRange) {
  auto b = two_frames();
  const uint8_t *j = nullptr;
  size_t n = 0;
  EXPECT_FALSE(pet_anim::frame(b.data(), b.size(), 2, &j, &n));
}

} // namespace

// Offset + longueur dépassent 2^32 : une somme 32 bits reviendrait dans le
// fichier. Doit être refusé, pas lu.
TEST(PetAnim, RejectsOffsetWrapAround) {
  auto b = two_frames();
  b[24] = 0xff; b[25] = 0xff; b[26] = 0xff; b[27] = 0xff; // offset image 1 = 0xFFFFFFFF
  EXPECT_FALSE(parse(b));
}

TEST(PetAnim, RejectsZeroLengthFrame) {
  auto b = two_frames();
  b[28] = 0; // longueur image 1 = 0
  EXPECT_FALSE(parse(b));
}
