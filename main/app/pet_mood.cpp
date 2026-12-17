#include "pet_mood.h"

#include <cstring>

namespace pet_mood {

const char *const kIds[kCount] = {
    "shiver",    "sick",     "panic",     "tired",     "impatient", "dance",   "soaked",   "sweaty",
    "snack",     "out_of_breath", "popcorn", "homesick", "swimsuit", "penguin", "nauseous", "worried",
    "curious",   "excited",  "sad",       "shush",     "building",  "lost",    "umbrella", "beanie",
    "sunglasses", "windswept", "hiding",  "sunset",    "asleep",    "yawn",    "coffee",   "santa",
    "pumpkin",   "party",    "new_year",  "prankster", "lazy",      "hello",   "bored",    "content"};

uint8_t parse(const char *ha_state) {
  // "unknown"/"unavailable" ne sont pas des ids : ils tombent dans le repli.
  if (ha_state == nullptr || ha_state[0] == 0) {
    return kContent;
  }
  for (uint8_t i = 0; i < kCount; i++) {
    if (strcmp(ha_state, kIds[i]) == 0) {
      return i;
    }
  }
  return kContent;
}

void copy_utf8(const char *in, char *out, size_t cap) {
  if (out == nullptr || cap == 0) {
    return;
  }
  if (in == nullptr) {
    out[0] = 0;
    return;
  }
  size_t n = strlen(in);
  if (n > cap - 1) {
    n = cap - 1;
    // Un octet de continuation (10xxxxxx) à la coupure : on recule jusqu'au
    // début du caractère pour ne jamais laisser une séquence tronquée.
    while (n > 0 && (static_cast<uint8_t>(in[n]) & 0xC0) == 0x80) {
      n--;
    }
  }
  memcpy(out, in, n);
  out[n] = 0;
}

void copy_attr(const char *in, char *out, size_t cap) {
  copy_utf8(in != nullptr && strcmp(in, "None") == 0 ? nullptr : in, out, cap);
}

Field classify(const char *watched_id, const char *entity_id, const char *attribute) {
  if (watched_id == nullptr || entity_id == nullptr || watched_id[0] == 0 ||
      strcmp(watched_id, entity_id) != 0) {
    return Field::kOther;
  }
  if (attribute == nullptr || attribute[0] == 0) {
    return Field::kState;
  }
  if (strcmp(attribute, "message") == 0) {
    return Field::kMessage;
  }
  if (strcmp(attribute, "reason") == 0) {
    return Field::kReason;
  }
  return Field::kOther;
}

} // namespace pet_mood
