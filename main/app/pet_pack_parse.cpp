#include "app/pet_pack_parse.h"

#include "cJSON.h"
#include <cstring>

namespace pet_pack_parse {

namespace {

// Le pack est généré en 640x640 à 15 i/s ; tout autre format ferait déborder
// la zone d'affichage ou le tampon du décodeur JPEG.
constexpr uint16_t kSize = 640;
constexpr uint16_t kFps = 15;

bool hex_color(const char *s, uint32_t *rgb) {
  if (!s || s[0] != '#' || strlen(s) != 7) {
    return false;
  }
  uint32_t v = 0;
  for (int i = 1; i < 7; ++i) {
    const char c = s[i];
    uint32_t d;
    if (c >= '0' && c <= '9') d = static_cast<uint32_t>(c - '0');
    else if (c >= 'a' && c <= 'f') d = static_cast<uint32_t>(c - 'a' + 10);
    else if (c >= 'A' && c <= 'F') d = static_cast<uint32_t>(c - 'A' + 10);
    else return false;
    v = (v << 4) | d;
  }
  *rgb = v;
  return true;
}

// Copie bornée qui recule jusqu'au début d'un caractère UTF-8 : un octet de
// continuation (10xxxxxx) en première position du reste coupé = on a coupé
// au milieu d'une séquence.
void copy_utf8(char *dst, size_t cap, const char *src) {
  size_t n = strlen(src);
  if (n >= cap) {
    n = cap - 1;
    while (n > 0 && (static_cast<uint8_t>(src[n]) & 0xC0) == 0x80) {
      --n;
    }
  }
  memcpy(dst, src, n);
  dst[n] = '\0';
}

} // namespace

bool meta(const char *json, size_t len, bool fr, Meta *out) {
  if (!json || len == 0 || !out) {
    return false;
  }
  // ParseWithLength : le tampon lu sur la carte n'est pas forcément terminé.
  cJSON *root = cJSON_ParseWithLength(json, len);
  if (!root) {
    return false;
  }
  bool ok = false;
  do {
    const cJSON *name = cJSON_GetObjectItem(root, "name");
    const cJSON *label = cJSON_IsObject(name) ? cJSON_GetObjectItem(name, fr ? "fr" : "en") : nullptr;
    const cJSON *size = cJSON_GetObjectItem(root, "size");
    const cJSON *fps = cJSON_GetObjectItem(root, "fps");
    const cJSON *bg = cJSON_GetObjectItem(root, "bg");
    if (!cJSON_IsString(label) || !label->valuestring[0] || !cJSON_IsNumber(size) || !cJSON_IsNumber(fps) ||
        !cJSON_IsString(bg)) {
      break;
    }
    if (size->valuedouble != kSize || fps->valuedouble != kFps) {
      break;
    }
    uint32_t rgb;
    if (!hex_color(bg->valuestring, &rgb)) {
      break;
    }
    Meta m{};
    copy_utf8(m.name, sizeof m.name, label->valuestring);
    m.bg_rgb = rgb;
    m.size = kSize;
    m.fps = kFps;
    *out = m;
    ok = true;
  } while (false);
  cJSON_Delete(root);
  return ok;
}

} // namespace pet_pack_parse
