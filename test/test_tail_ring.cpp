// Ring des « dernières lignes avant le reset ». Valeurs attendues écrites à la
// main : un ring de 8 octets garde les 8 derniers octets écrits, dans l'ordre.

#include <gtest/gtest.h>

#include <cstring>
#include <string>

#include "sys/tail_ring.h"

namespace {

using Store8 = tail_ring::Store<8>;

std::string out(const Store8 &s, size_t cap = 64) {
  char buf[64];
  const size_t n = tail_ring::copy_out(s, buf, cap);
  return std::string(buf, n);
}

Store8 fresh() {
  Store8 s;
  memset(&s, 0xA5, sizeof s); // mémoire non initialisée après mise sous tension
  tail_ring::reset(s);
  return s;
}

TEST(TailRing, GarbageIsInvalid) {
  Store8 s;
  memset(&s, 0xA5, sizeof s);
  EXPECT_FALSE(tail_ring::valid(s));
}

TEST(TailRing, ResetIsValidAndEmpty) {
  Store8 s = fresh();
  EXPECT_TRUE(tail_ring::valid(s));
  EXPECT_EQ(out(s), "");
}

TEST(TailRing, KeepsShortWrites) {
  Store8 s = fresh();
  tail_ring::append(s, "abc", 3);
  tail_ring::append(s, "de", 2);
  EXPECT_EQ(out(s), "abcde");
}

TEST(TailRing, WrapKeepsNewestInOrder) {
  Store8 s = fresh();
  tail_ring::append(s, "12345", 5);
  tail_ring::append(s, "6789A", 5);
  EXPECT_EQ(out(s), "3456789A");
}

TEST(TailRing, WriteLongerThanCapacityKeepsItsTail) {
  Store8 s = fresh();
  tail_ring::append(s, "xy", 2);
  tail_ring::append(s, "0123456789", 10);
  EXPECT_EQ(out(s), "23456789");
  tail_ring::append(s, "Z", 1);
  EXPECT_EQ(out(s), "3456789Z");
}

TEST(TailRing, SmallDestinationGetsNewest) {
  Store8 s = fresh();
  tail_ring::append(s, "12345", 5);
  tail_ring::append(s, "6789A", 5);
  EXPECT_EQ(out(s, 3), "89A");
}

TEST(TailRing, CorruptBoundsAreInvalid) {
  Store8 s = fresh();
  s.head = 8;
  EXPECT_FALSE(tail_ring::valid(s));
  s = fresh();
  s.len = 9;
  EXPECT_FALSE(tail_ring::valid(s));
}

TEST(TailRing, PartialRingHeadMatchesLen) {
  // Tant que le ring n'a pas fait le tour, head == len : un état où ils
  // diffèrent sans ring plein est une mémoire corrompue.
  Store8 s = fresh();
  s.head = 3;
  s.len = 5;
  EXPECT_FALSE(tail_ring::valid(s));
}

} // namespace
