// Voice assistant messages of the ESPHome native API. Expected bytes are
// written by hand from the field numbers of esphome's api.proto (dev,
// 2026-11-28): VoiceAssistantRequest {start=1, flags=3, audio_settings=4
// {noise_suppression_level=1, auto_gain=2, volume_multiplier=3 (float)}},
// VoiceAssistantAudio
// {data=1, end=2}, SubscribeVoiceAssistantRequest {subscribe=1, flags=2},
// VoiceAssistantResponse {port=1, error=2}, VoiceAssistantEventResponse
// {event_type=1, data=2 {name=1, value=2}}. Tag byte = field << 3 | wire.

#include <gtest/gtest.h>

#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

#include "net/esphome_pb.h"
#include "net/esphome_voice_pb.h"

namespace {

using esphome_pb::Writer;

std::vector<uint8_t> bytes_of(const Writer &w) {
  return std::vector<uint8_t>(w.data(), w.data() + w.size());
}

TEST(EsphomeVoicePb, RequestStartWakeWord) {
  uint8_t buf[16];
  Writer w(buf, sizeof buf);
  esphome_voice::encode_request(w, true, esphome_voice::kRequestUseWakeWord,
                                nullptr);
  ASSERT_TRUE(w.ok());
  EXPECT_EQ(bytes_of(w), (std::vector<uint8_t>{0x08, 0x01, 0x18, 0x02}));
}

TEST(EsphomeVoicePb, RequestStartWithAudioSettings) {
  uint8_t buf[32];
  Writer w(buf, sizeof buf);
  const esphome_voice::AudioSettings a{2, 31, 1.0f};
  esphome_voice::encode_request(w, true, esphome_voice::kRequestUseWakeWord,
                                &a);
  ASSERT_TRUE(w.ok());
  // 0x22 = field 4, LEN; 9 bytes: 08 02 | 10 1f | 1d + 1.0f little-endian.
  EXPECT_EQ(bytes_of(w),
            (std::vector<uint8_t>{0x08, 0x01, 0x18, 0x02, 0x22, 0x09, 0x08,
                                  0x02, 0x10, 0x1f, 0x1d, 0x00, 0x00, 0x80,
                                  0x3f}));
}

TEST(EsphomeVoicePb, RequestStartWithWakeWordPhrase) {
  // Wake word détecté sur la tablette : VAD seul (HA démarre au STT) et le
  // mot entendu en champ 5 (wake_word_phrase).
  uint8_t buf[40];
  Writer w(buf, sizeof buf);
  const esphome_voice::AudioSettings a{2, 31, 1.0f};
  esphome_voice::encode_request(w, true, esphome_voice::kRequestUseVad, &a,
                                "Alexa");
  ASSERT_TRUE(w.ok());
  // 0x2a = field 5, LEN ; 5 octets "Alexa".
  EXPECT_EQ(bytes_of(w),
            (std::vector<uint8_t>{0x08, 0x01, 0x18, 0x01, 0x22, 0x09, 0x08,
                                  0x02, 0x10, 0x1f, 0x1d, 0x00, 0x00, 0x80,
                                  0x3f, 0x2a, 0x05, 0x41, 0x6c, 0x65, 0x78,
                                  0x61}));
}

TEST(EsphomeVoicePb, RequestEmptyPhraseIsOmitted) {
  uint8_t buf[32];
  Writer w(buf, sizeof buf);
  esphome_voice::encode_request(w, true, esphome_voice::kRequestUseWakeWord,
                                nullptr, "");
  ASSERT_TRUE(w.ok());
  EXPECT_EQ(bytes_of(w), (std::vector<uint8_t>{0x08, 0x01, 0x18, 0x02}));
}

TEST(EsphomeVoicePb, RequestSettingsTooBigFailsWriter) {
  uint8_t buf[8];
  Writer w(buf, sizeof buf);
  const esphome_voice::AudioSettings a{2, 31, 1.0f};
  esphome_voice::encode_request(w, true, esphome_voice::kRequestUseWakeWord,
                                &a);
  EXPECT_FALSE(w.ok());
}

TEST(EsphomeVoicePb, DeployedAudioSettingsInHaRange) {
  // HA AudioSettings.__post_init__ raises outside these ranges, which would
  // kill every run.
  EXPECT_LE(esphome_voice::kAudioSettings.noise_suppression_level, 4u);
  EXPECT_LE(esphome_voice::kAudioSettings.auto_gain_dbfs, 31u);
  EXPECT_GT(esphome_voice::kAudioSettings.volume_multiplier, 0.0f);
}

TEST(EsphomeVoicePb, RequestStop) {
  uint8_t buf[16];
  Writer w(buf, sizeof buf);
  esphome_voice::encode_request(w, false, 0, nullptr);
  ASSERT_TRUE(w.ok());
  EXPECT_TRUE(bytes_of(w).empty());
}

TEST(EsphomeVoicePb, AudioChunk) {
  uint8_t buf[16];
  Writer w(buf, sizeof buf);
  const uint8_t pcm[4] = {0x01, 0x02, 0xfe, 0xff};
  esphome_voice::encode_audio(w, pcm, sizeof pcm, false);
  ASSERT_TRUE(w.ok());
  EXPECT_EQ(bytes_of(w),
            (std::vector<uint8_t>{0x0a, 0x04, 0x01, 0x02, 0xfe, 0xff}));
}

TEST(EsphomeVoicePb, AudioEnd) {
  uint8_t buf[16];
  Writer w(buf, sizeof buf);
  esphome_voice::encode_audio(w, nullptr, 0, true);
  ASSERT_TRUE(w.ok());
  EXPECT_EQ(bytes_of(w), (std::vector<uint8_t>{0x10, 0x01}));
}

TEST(EsphomeVoicePb, FeatureFlagsAreVoiceAndApiAudio) {
  EXPECT_EQ(esphome_voice::kFeatureFlags, 5u);
}

// What Home Assistant really sends: aioesphomeapi encodes API audio as
// 1 << 2 (api.proto comment: "Not 2 or 4: aioesphomeapi sends API audio as
// 1 << 2"), not the proto's API_AUDIO = 1. ESPHome accepts any subscription
// and learns the transport from the response port; so must we.
TEST(EsphomeVoicePb, SubscribeFromHomeAssistantIsAccepted) {
  const uint8_t msg[] = {0x08, 0x01, 0x10, 0x04};
  esphome_voice::Subscribe s{};
  ASSERT_TRUE(esphome_voice::decode_subscribe(msg, sizeof msg, &s));
  EXPECT_TRUE(s.subscribe);
  EXPECT_EQ(s.flags, 4u);
  EXPECT_TRUE(esphome_voice::accepts(s));
}

TEST(EsphomeVoicePb, SubscribeWithoutFlagsIsAccepted) {
  const uint8_t msg[] = {0x08, 0x01};
  esphome_voice::Subscribe s{};
  ASSERT_TRUE(esphome_voice::decode_subscribe(msg, sizeof msg, &s));
  EXPECT_TRUE(esphome_voice::accepts(s));
}

TEST(EsphomeVoicePb, UnsubscribeIsNotAccepted) {
  const esphome_voice::Subscribe s{false, 4};
  EXPECT_FALSE(esphome_voice::accepts(s));
}

TEST(EsphomeVoicePb, UnsubscribeIsEmptyMessage) {
  esphome_voice::Subscribe s{true, 7};
  ASSERT_TRUE(esphome_voice::decode_subscribe(nullptr, 0, &s));
  EXPECT_FALSE(s.subscribe);
  EXPECT_EQ(s.flags, 0u);
}

TEST(EsphomeVoicePb, ResponsePortZeroMeansApiAudio) {
  esphome_voice::Response r{99, true};
  ASSERT_TRUE(esphome_voice::decode_response(nullptr, 0, &r));
  EXPECT_EQ(r.port, 0u);
  EXPECT_FALSE(r.error);
}

TEST(EsphomeVoicePb, ResponseError) {
  const uint8_t msg[] = {0x10, 0x01};
  esphome_voice::Response r{};
  ASSERT_TRUE(esphome_voice::decode_response(msg, sizeof msg, &r));
  EXPECT_TRUE(r.error);
}

TEST(EsphomeVoicePb, ResponseUdpPort) {
  const uint8_t msg[] = {0x08, 0xb9, 0x60}; // 12345
  esphome_voice::Response r{};
  ASSERT_TRUE(esphome_voice::decode_response(msg, sizeof msg, &r));
  EXPECT_EQ(r.port, 12345u);
}

TEST(EsphomeVoicePb, EventSttEnd) {
  const uint8_t msg[] = {0x08, 0x04, 0x12, 0x0c, 0x0a, 0x04, 't', 'e',
                         'x',  't',  0x12, 0x04, 'a',  'l',  'l', 'o'};
  esphome_voice::EventMsg ev{};
  ASSERT_TRUE(esphome_voice::decode_event(msg, sizeof msg, &ev));
  EXPECT_EQ(ev.type, 4u);
  EXPECT_STREQ(ev.text, "allo");
  EXPECT_STREQ(ev.code, "");
}

TEST(EsphomeVoicePb, EventErrorCodeAndMessage) {
  const uint8_t msg[] = {0x12, 0x0a, 0x0a, 0x04, 'c', 'o', 'd', 'e', 0x12,
                         0x02, 'x',  'y',  0x12, 0x0b, 0x0a, 0x07, 'm', 'e',
                         's',  's',  'a',  'g',  'e',  0x12, 0x00};
  esphome_voice::EventMsg ev{};
  ASSERT_TRUE(esphome_voice::decode_event(msg, sizeof msg, &ev));
  EXPECT_EQ(ev.type, 0u); // ERROR: field 1 absent = 0
  EXPECT_STREQ(ev.code, "xy");
  EXPECT_STREQ(ev.message, "");
}

TEST(EsphomeVoicePb, EventTextTruncated) {
  const std::string text(300, 'a');
  std::vector<uint8_t> msg = {0x08, 0x04, 0x12};
  // data = {0a 04 "text"} {12 ac 02 <300 bytes>} : 6 + 3 + 300 = 309 = b5 02
  msg.push_back(0xb5);
  msg.push_back(0x02);
  const uint8_t name[] = {0x0a, 0x04, 't', 'e', 'x', 't', 0x12, 0xac, 0x02};
  msg.insert(msg.end(), name, name + sizeof name);
  msg.insert(msg.end(), text.begin(), text.end());
  esphome_voice::EventMsg ev{};
  ASSERT_TRUE(esphome_voice::decode_event(msg.data(), msg.size(), &ev));
  EXPECT_EQ(strlen(ev.text), sizeof(ev.text) - 1);
  EXPECT_EQ(ev.text[0], 'a');
}

TEST(EsphomeVoicePb, EventMalformedIsRejected) {
  const uint8_t msg[] = {0x08, 0x04, 0x12, 0x20, 0x0a}; // length past the end
  esphome_voice::EventMsg ev{};
  EXPECT_FALSE(esphome_voice::decode_event(msg, sizeof msg, &ev));
}

} // namespace
