// Décision du wake word local. Valeurs attendues calculées à la main à partir
// des paramètres du modèle alexa v2 (entrée int8 scale 0,10196078 zp -128,
// sortie uint8 scale 1/256) et de son manifeste.

#include <gtest/gtest.h>

#include <algorithm>
#include <cstdlib>
#include <cstring>
#include <vector>

#include "app/wake_word_logic.h"

namespace {

constexpr float kInScale = 0.10196078568696976f;
constexpr int32_t kInZp = -128;

TEST(WakeWordQuantize, ZeroIsZeroPoint) {
  EXPECT_EQ(ww_logic::quantize(0, kInScale, kInZp), -128);
}

TEST(WakeWordQuantize, MidValue) {
  // 300 × 0,0390625 = 11,71875 ; / 0,10196078 = 114,93 ; arrondi 115 ; -128 = -13
  EXPECT_EQ(ww_logic::quantize(300, kInScale, kInZp), -13);
}

TEST(WakeWordQuantize, ClampsHigh) {
  // 666 × 0,0390625 = 26,015625 ; / 0,10196078 = 255,15 -> 255 - 128 = 127
  EXPECT_EQ(ww_logic::quantize(666, kInScale, kInZp), 127);
  EXPECT_EQ(ww_logic::quantize(65535, kInScale, kInZp), 127);
}

TEST(WakeWordDequantize, OutputScale) {
  EXPECT_FLOAT_EQ(ww_logic::dequantize(0, 1.0f / 256, 0), 0.0f);
  EXPECT_FLOAT_EQ(ww_logic::dequantize(255, 1.0f / 256, 0), 255.0f / 256);
  EXPECT_FLOAT_EQ(ww_logic::dequantize(128, 1.0f / 256, 0), 0.5f);
}

TEST(WakeWordDetector, NeedsFullWindow) {
  ww_logic::Detector d(0.9f, 5);
  for (int i = 0; i < 4; i++) {
    EXPECT_FALSE(d.push(1.0f));
  }
  EXPECT_TRUE(d.push(1.0f));
}

TEST(WakeWordDetector, MeanMustExceedCutoff) {
  ww_logic::Detector d(0.9f, 5);
  // moyenne exactement 0,9 : pas de détection (> strict, comme microWakeWord)
  for (int i = 0; i < 5; i++) {
    EXPECT_FALSE(d.push(0.9f));
  }
  EXPECT_FLOAT_EQ(d.last_mean(), 0.9f);
  // fenêtre glissante : 0,9 ×4 + 1,0 = 0,92
  EXPECT_TRUE(d.push(1.0f));
}

TEST(WakeWordDetector, SlidingWindowDropsOldest) {
  ww_logic::Detector d(0.5f, 3);
  EXPECT_FALSE(d.push(0.0f));
  EXPECT_FALSE(d.push(0.0f));
  EXPECT_FALSE(d.push(1.0f)); // 0,33
  EXPECT_TRUE(d.push(1.0f));  // 0,67 : le premier 0 est sorti
}

TEST(WakeWordDetector, RefractoryAfterDetection) {
  // Après une détection la fenêtre repart vide : la fin du même « Alexa » ne
  // peut pas redéclencher avant `window` nouvelles inférences.
  ww_logic::Detector d(0.5f, 3);
  for (int i = 0; i < 2; i++) {
    d.push(1.0f);
  }
  EXPECT_TRUE(d.push(1.0f));
  EXPECT_FALSE(d.push(1.0f));
  EXPECT_FALSE(d.push(1.0f));
  EXPECT_TRUE(d.push(1.0f));
}

TEST(WakeWordDetector, ResetEmptiesWindow) {
  ww_logic::Detector d(0.5f, 2);
  d.push(1.0f);
  d.reset();
  EXPECT_FALSE(d.push(1.0f));
  EXPECT_TRUE(d.push(1.0f));
}

constexpr char kAlexaJson[] = R"({
  "type": "micro",
  "wake_word": "Alexa",
  "author": "Kevin Ahrendt",
  "model": "alexa.tflite",
  "trained_languages": ["en"],
  "version": 2,
  "micro": {
    "probability_cutoff": 0.9,
    "sliding_window_size": 5,
    "feature_step_size": 10,
    "tensor_arena_size": 22348,
    "minimum_esphome_version": "2024.7.0"
  }
})";

TEST(WakeWordManifest, ParsesAlexa) {
  ww_logic::Manifest m;
  ASSERT_TRUE(ww_logic::parse_manifest(kAlexaJson, strlen(kAlexaJson), &m));
  EXPECT_STREQ(m.wake_word, "Alexa");
  EXPECT_FLOAT_EQ(m.cutoff, 0.9f);
  EXPECT_EQ(m.window, 5);
  EXPECT_EQ(m.step_ms, 10);
  EXPECT_EQ(m.arena, 22348u);
}

bool parses(const char *json) {
  ww_logic::Manifest m;
  return ww_logic::parse_manifest(json, strlen(json), &m);
}

TEST(WakeWordManifest, RejectsBadValues) {
  EXPECT_FALSE(parses(""));
  EXPECT_FALSE(parses("{"));
  // pas de bloc micro
  EXPECT_FALSE(parses(R"({"wake_word":"x"})"));
  // seuil hors ]0,1[
  EXPECT_FALSE(parses(R"({"wake_word":"x","micro":{"probability_cutoff":1.5,"sliding_window_size":5,"feature_step_size":10,"tensor_arena_size":1000}})"));
  // pas de 20 ms : notre frontend est réglé sur 10 ms
  EXPECT_FALSE(parses(R"({"wake_word":"x","micro":{"probability_cutoff":0.9,"sliding_window_size":5,"feature_step_size":20,"tensor_arena_size":1000}})"));
  // fenêtre nulle
  EXPECT_FALSE(parses(R"({"wake_word":"x","micro":{"probability_cutoff":0.9,"sliding_window_size":0,"feature_step_size":10,"tensor_arena_size":1000}})"));
  // arène absente
  EXPECT_FALSE(parses(R"({"wake_word":"x","micro":{"probability_cutoff":0.9,"sliding_window_size":5,"feature_step_size":10}})"));
  // nom vide
  EXPECT_FALSE(parses(R"({"wake_word":"","micro":{"probability_cutoff":0.9,"sliding_window_size":5,"feature_step_size":10,"tensor_arena_size":1000}})"));
}

TEST(WakeWordManifest, LongNameIsTruncatedNotOverflowed) {
  ww_logic::Manifest m;
  const char *j = R"({"wake_word":"a very very very long wake word name here","micro":{"probability_cutoff":0.9,"sliding_window_size":5,"feature_step_size":10,"tensor_arena_size":1000}})";
  ASSERT_TRUE(ww_logic::parse_manifest(j, strlen(j), &m));
  EXPECT_EQ(strlen(m.wake_word), sizeof m.wake_word - 1);
}

// --- Gain automatique avant le modèle ----------------------------------------
// Le micro brut est ~20 dB sous ce que le modèle a vu : les scores plafonnaient
// à 0,89 sur la tablette (2026-11-29). Valeurs attendues à la main :
// cible 16383 (moitié de la pleine échelle), montée 0,5 dB par trame.

std::vector<int16_t> frame(int16_t peak, size_t n = 512) {
  std::vector<int16_t> f(n, 0);
  f[n / 2] = peak;
  f[n / 2 + 1] = static_cast<int16_t>(-peak);
  return f;
}

int16_t peak_of(const std::vector<int16_t> &f) {
  int16_t p = 0;
  for (int16_t v : f) {
    p = std::max<int16_t>(p, static_cast<int16_t>(std::abs(v)));
  }
  return p;
}

TEST(WakeWordAgc, LoudSpeechIsNotTouched) {
  ww_logic::Agc a;
  std::vector<int16_t> f = frame(30000);
  a.process(f.data(), f.size());
  EXPECT_EQ(peak_of(f), 30000); // jamais d'atténuation sous le gain 1
}

TEST(WakeWordAgc, GainRisesHalfDecibelPerFrame) {
  ww_logic::Agc a;
  std::vector<int16_t> f = frame(1000);
  a.process(f.data(), f.size());
  // 1re trame : gain 1 × 10^(0,5/20) = 1,0593 -> 1059
  EXPECT_EQ(peak_of(f), 1059);
  f = frame(1000);
  a.process(f.data(), f.size());
  EXPECT_EQ(peak_of(f), 1122); // 1,0593² = 1,1220
}

TEST(WakeWordAgc, ReachesTargetThenHolds) {
  ww_logic::Agc a;
  std::vector<int16_t> f;
  for (int k = 0; k < 200; k++) {
    f = frame(1000);
    a.process(f.data(), f.size());
  }
  // 16383 / 1000 = 16,38 < 20 : la crête atteint la cible.
  EXPECT_NEAR(peak_of(f), 16383, 2);
}

TEST(WakeWordAgc, GainIsCapped) {
  ww_logic::Agc a;
  std::vector<int16_t> f;
  for (int k = 0; k < 200; k++) {
    f = frame(100);
    a.process(f.data(), f.size());
  }
  EXPECT_EQ(peak_of(f), 2000); // plafond ×20
}

TEST(WakeWordAgc, SuddenLoudFrameDoesNotClip) {
  // Gain monté sur du calme, puis « Alexa » fort : la trame forte est
  // ramenée à la cible dès elle-même (crête mesurée avant le gain).
  ww_logic::Agc a;
  std::vector<int16_t> f;
  for (int k = 0; k < 200; k++) {
    f = frame(100);
    a.process(f.data(), f.size());
  }
  f = frame(20000);
  a.process(f.data(), f.size());
  EXPECT_EQ(peak_of(f), 20000); // gain retombé à 1, pas 20 × 20000
}

TEST(WakeWordAgc, SilenceStaysSilent) {
  ww_logic::Agc a;
  std::vector<int16_t> f(512, 0);
  a.process(f.data(), f.size());
  EXPECT_EQ(peak_of(f), 0);
}

} // namespace
