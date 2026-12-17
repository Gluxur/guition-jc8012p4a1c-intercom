#include "app/pet_anim.h"

namespace pet_anim {

namespace {

constexpr size_t kHeader = 16;
constexpr size_t kEntry = 8;

// Lecture little-endian explicite : pas d'alignement ni d'endianness hôte supposés.
uint16_t rd16(const uint8_t *p) { return static_cast<uint16_t>(p[0] | (p[1] << 8)); }
uint32_t rd32(const uint8_t *p) {
  return static_cast<uint32_t>(p[0]) | (static_cast<uint32_t>(p[1]) << 8) | (static_cast<uint32_t>(p[2]) << 16) |
         (static_cast<uint32_t>(p[3]) << 24);
}

} // namespace

bool parse(const uint8_t *data, size_t len, Info *out) {
  if (!data || !out || len < kHeader) return false;
  if (data[0] != 'P' || data[1] != 'E' || data[2] != 'T' || data[3] != 'A') return false;
  if (rd16(data + 4) != 1) return false;
  Info info{rd16(data + 8), rd16(data + 10), rd16(data + 12), rd16(data + 14)};
  // Le décodeur JPEG matériel travaille par blocs de 16 px.
  if (info.width == 0 || info.height == 0 || info.width % 16 || info.height % 16) return false;
  if (info.fps == 0 || info.frame_count == 0) return false;
  const size_t table_end = kHeader + static_cast<size_t>(info.frame_count) * kEntry;
  if (table_end > len) return false;
  for (uint16_t i = 0; i < info.frame_count; i++) {
    const uint8_t *e = data + kHeader + static_cast<size_t>(i) * kEntry;
    const uint64_t off = rd32(e), n = rd32(e + 4);
    if (off < table_end || n == 0 || off + n > len) return false;
  }
  *out = info;
  return true;
}

bool frame(const uint8_t *data, size_t len, uint16_t i, const uint8_t **jpeg, size_t *jpeg_len) {
  Info info;
  // Re-valide : un tampon corrompu ne doit jamais mener à une lecture hors bornes.
  if (!jpeg || !jpeg_len || !parse(data, len, &info) || i >= info.frame_count) return false;
  const uint8_t *e = data + kHeader + static_cast<size_t>(i) * kEntry;
  *jpeg = data + rd32(e);
  *jpeg_len = rd32(e + 4);
  return true;
}

} // namespace pet_anim
