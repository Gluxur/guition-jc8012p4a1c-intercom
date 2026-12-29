#include "esphome_voice_pb.h"

#include <cstring>

#include "net/esphome_pb.h"

namespace esphome_voice {
namespace {

void copy_str(char *dst, size_t cap, const uint8_t *p, size_t n) {
  const size_t k = n < cap - 1 ? n : cap - 1;
  if (k > 0) {
    memcpy(dst, p, k);
  }
  dst[k] = '\0';
}

bool name_is(const uint8_t *p, size_t n, const char *s) {
  return n == strlen(s) && memcmp(p, s, n) == 0;
}

// One VoiceAssistantEventData {name = 1, value = 2}.
bool decode_pair(const uint8_t *p, size_t n, EventMsg *out) {
  esphome_pb::Reader r(p, n);
  const uint8_t *name = nullptr;
  size_t name_len = 0;
  const uint8_t *value = nullptr;
  size_t value_len = 0;
  while (r.next()) {
    if (r.field() == 1) {
      name = r.as_bytes(&name_len);
    } else if (r.field() == 2) {
      value = r.as_bytes(&value_len);
    }
  }
  if (!r.ok()) {
    return false;
  }
  if (name == nullptr) {
    return true;
  }
  const uint8_t empty = 0;
  if (value == nullptr) {
    value = &empty;
    value_len = 0;
  }
  if (name_is(name, name_len, "text")) {
    copy_str(out->text, sizeof out->text, value, value_len);
  } else if (name_is(name, name_len, "code")) {
    copy_str(out->code, sizeof out->code, value, value_len);
  } else if (name_is(name, name_len, "message")) {
    copy_str(out->message, sizeof out->message, value, value_len);
  }
  return true;
}

} // namespace

bool decode_subscribe(const uint8_t *p, size_t n, Subscribe *out) {
  *out = Subscribe{false, 0};
  esphome_pb::Reader r(p, n);
  while (r.next()) {
    if (r.field() == 1) {
      out->subscribe = r.as_bool();
    } else if (r.field() == 2) {
      out->flags = r.as_u32();
    }
  }
  return r.ok();
}

bool decode_response(const uint8_t *p, size_t n, Response *out) {
  *out = Response{0, false};
  esphome_pb::Reader r(p, n);
  while (r.next()) {
    if (r.field() == 1) {
      out->port = r.as_u32();
    } else if (r.field() == 2) {
      out->error = r.as_bool();
    }
  }
  return r.ok();
}

bool decode_event(const uint8_t *p, size_t n, EventMsg *out) {
  memset(out, 0, sizeof *out);
  esphome_pb::Reader r(p, n);
  while (r.next()) {
    if (r.field() == 1) {
      out->type = r.as_u32();
    } else if (r.field() == 2) {
      size_t len = 0;
      const uint8_t *d = r.as_bytes(&len);
      if (d != nullptr && !decode_pair(d, len, out)) {
        return false;
      }
    }
  }
  return r.ok();
}

void encode_request(esphome_pb::Writer &w, bool start, uint32_t flags,
                    const AudioSettings *audio, const char *wake_word_phrase) {
  w.boolean(1, start);
  w.u32(3, flags);
  if (audio != nullptr) {
    uint8_t inner[16];
    esphome_pb::Writer m(inner, sizeof inner);
    m.u32(1, audio->noise_suppression_level);
    m.u32(2, audio->auto_gain_dbfs);
    m.f32(3, audio->volume_multiplier);
    if (m.ok()) {
      w.bytes(4, m.data(), m.size());
    }
  }
  w.str(5, wake_word_phrase);
}

void encode_audio(esphome_pb::Writer &w, const void *pcm, size_t bytes,
                  bool end) {
  w.bytes(1, pcm, bytes);
  w.boolean(2, end);
}

bool accepts(const Subscribe &s) { return s.subscribe; }

} // namespace esphome_voice
