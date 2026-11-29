#pragma once

#include <cstddef>
#include <cstdint>

// Ring d'octets qui garde les N derniers octets écrits, posé sur une mémoire
// fournie par l'appelant — en pratique de la mémoire LP non initialisée
// (RTC_NOINIT_ATTR) qui survit à un reset logiciel ou à un watchdog. Logique
// pure, sans verrou : l'appelant sérialise. Testée sur host.
//
// Au premier démarrage après une mise sous tension la mémoire contient
// n'importe quoi : valid() le détecte (magic, bornes) avant toute lecture.
namespace tail_ring {

inline constexpr uint32_t kMagic = 0x1A57B0D5;

template <size_t N> struct Store {
  uint32_t magic;
  uint32_t head; // prochaine position d'écriture, < N
  uint32_t len;  // octets valides, <= N
  char data[N];
};

// Magic posé et bornes cohérentes.
bool valid(uint32_t magic, uint32_t head, uint32_t len, size_t cap);

// Ajoute `n` octets ; au-delà de `cap`, les plus anciens sont écrasés.
void append(char *data, size_t cap, uint32_t *head, uint32_t *len,
            const char *src, size_t n);

// Copie le contenu, du plus ancien au plus récent, dans `dst` (au plus
// `dst_cap` octets : les plus RÉCENTS si ça ne tient pas). Renvoie le nombre
// d'octets copiés. Ne consomme rien.
size_t copy_out(const char *data, size_t cap, uint32_t head, uint32_t len,
                char *dst, size_t dst_cap);

template <size_t N> void reset(Store<N> &s) {
  s.head = 0;
  s.len = 0;
  s.magic = kMagic;
}
template <size_t N> bool valid(const Store<N> &s) {
  return valid(s.magic, s.head, s.len, N);
}
template <size_t N> void append(Store<N> &s, const char *src, size_t n) {
  append(s.data, N, &s.head, &s.len, src, n);
}
template <size_t N> size_t copy_out(const Store<N> &s, char *dst, size_t cap) {
  return copy_out(s.data, N, s.head, s.len, dst, cap);
}

} // namespace tail_ring
