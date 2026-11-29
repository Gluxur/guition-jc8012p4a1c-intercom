#pragma once

// Voice Assistant messages of the ESPHome native API (esphome api.proto,
// checked 2026-11-28): encoding/decoding only, no I/O — host-tested.
// "Device" = this board (ESPHome calls it the server), "client" = HA.

#include <cstddef>
#include <cstdint>

namespace esphome_pb {
class Writer;
}

namespace esphome_voice {

// DeviceInfoResponse.voice_assistant_feature_flags (field 17), bits of
// esphome voice_assistant.h: VOICE_ASSISTANT (1) | API_AUDIO (4). Nothing
// else: no speaker, no timers, no announcements.
inline constexpr uint32_t kFeatureFlags = 1u | 4u;
// VoiceAssistantRequest.flags
inline constexpr uint32_t kRequestUseVad = 1;
inline constexpr uint32_t kRequestUseWakeWord = 2;

// VoiceAssistantEvent values used by the app.
enum class Event : uint32_t {
  kError = 0,
  kRunStart = 1,
  kRunEnd = 2,
  kSttStart = 3,
  kSttEnd = 4,
  kIntentStart = 5,
  kIntentEnd = 6,
  kTtsStart = 7,
  kTtsEnd = 8,
  kWakeWordStart = 9,
  kWakeWordEnd = 10,
  kSttVadStart = 11,
  kSttVadEnd = 12,
};

struct Subscribe {
  bool subscribe;
  uint32_t flags;
};

struct Response {
  uint32_t port; // 0 = audio goes over the API connection
  bool error;
};

// VoiceAssistantEventResponse with the data pairs the app reads copied out
// (NUL-terminated, truncated): "text" (STT_END, TTS_START), "code" and
// "message" (ERROR). Other pairs are ignored.
struct EventMsg {
  uint32_t type;
  char text[192];
  char code[48];
  char message[96];
};

// false = malformed (truncated field, bad wire type).
bool decode_subscribe(const uint8_t *p, size_t n, Subscribe *out);
bool decode_response(const uint8_t *p, size_t n, Response *out);
bool decode_event(const uint8_t *p, size_t n, EventMsg *out);

// Whether a decoded subscription takes the voice assistant. The flags are NOT
// a reliable transport hint: aioesphomeapi sends API audio as 1 << 2 while
// api.proto says 1. Like ESPHome, any subscribe = true is accepted; the
// transport comes from VoiceAssistantResponse.port (0 = API audio).
[[nodiscard]] bool accepts(const Subscribe &s);

// VoiceAssistantRequest.audio_settings (VoiceAssistantAudioSettings): what HA
// applies to our stream before wake word / VAD / STT (speex in
// assist_pipeline/audio_enhancer). Ranges enforced by HA's AudioSettings:
// out of range raises and kills the run.
struct AudioSettings {
  uint32_t noise_suppression_level; // 0 = off .. 4 = max
  uint32_t auto_gain_dbfs;          // 0 = off .. 31
  float volume_multiplier;          // 1.0 = unchanged
};

// Pourquoi : un seul micro, posé loin de la bouche, dans une pièce avec télé —
// en 2026-11, le VAD de HA n'a jamais vu de silence (9 s pour « allume
// lumière tv ») et Speech-to-Phrase, qui annonce préférer réduction de bruit
// et gain auto, n'a rien reconnu. Valeurs de l'exemple de la doc ESPHome
// voice_assistant (2 / 31 dBFS). volume_multiplier écrit explicitement : son
// défaut protobuf est 0.0, pas 1.0.
inline constexpr AudioSettings kAudioSettings{2, 31, 1.0f};

// VoiceAssistantRequest (id 90). `audio` nullptr = no audio_settings field
// (stop requests). `wake_word_phrase` (field 5): the word the tablet heard
// itself, sent with flags = kRequestUseVad so HA starts at STT; nullptr or
// "" = not written.
void encode_request(esphome_pb::Writer &w, bool start, uint32_t flags,
                    const AudioSettings *audio,
                    const char *wake_word_phrase = nullptr);
// VoiceAssistantAudio (id 106): `bytes` of s16le PCM, or end of stream.
void encode_audio(esphome_pb::Writer &w, const void *pcm, size_t bytes,
                  bool end);

} // namespace esphome_voice
