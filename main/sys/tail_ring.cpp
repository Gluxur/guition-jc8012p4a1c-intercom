#include "sys/tail_ring.h"

#include <cstring>

namespace tail_ring {

bool valid(uint32_t magic, uint32_t head, uint32_t len, size_t cap) {
  if (magic != kMagic || head >= cap || len > cap) {
    return false;
  }
  // Avant le premier tour, on écrit depuis 0 : head == len. Après, len == cap.
  return len == cap || head == len;
}

void append(char *data, size_t cap, uint32_t *head, uint32_t *len,
            const char *src, size_t n) {
  if (n >= cap) {
    src += n - cap; // seule la fin peut survivre
    n = cap;
  }
  size_t first = cap - *head;
  if (first > n) {
    first = n;
  }
  memcpy(data + *head, src, first);
  memcpy(data, src + first, n - first);
  *head = static_cast<uint32_t>((*head + n) % cap);
  const size_t l = *len + n;
  *len = static_cast<uint32_t>(l > cap ? cap : l);
}

size_t copy_out(const char *data, size_t cap, uint32_t head, uint32_t len,
                char *dst, size_t dst_cap) {
  size_t n = len < dst_cap ? len : dst_cap;
  // Les n plus récents finissent à head.
  const size_t start = (head + cap - n) % cap;
  size_t first = cap - start;
  if (first > n) {
    first = n;
  }
  memcpy(dst, data + start, first);
  memcpy(dst + first, data, n - first);
  return n;
}

} // namespace tail_ring
