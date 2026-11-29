#include "app/wake_word_logic.h"

#include <cmath>
#include <cstring>
#include <memory>

#include "app/wake_word_frontend.h"
#include "cJSON.h"

namespace ww_logic {

int8_t quantize(uint16_t feature, float scale, int32_t zero_point) {
  const float x = static_cast<float>(feature) * ww_frontend::kFeatureScale;
  const long q = std::lround(x / scale) + zero_point;
  if (q < -128) {
    return -128;
  }
  if (q > 127) {
    return 127;
  }
  return static_cast<int8_t>(q);
}

float dequantize(uint8_t q, float scale, int32_t zero_point) {
  return static_cast<float>(static_cast<int32_t>(q) - zero_point) * scale;
}

Detector::Detector(float cutoff, uint8_t window)
    : cutoff_(cutoff),
      window_(window == 0 ? 1 : (window > kMaxWindow ? kMaxWindow : window)) {}

bool Detector::push(float p) {
  probs_[next_] = p;
  next_ = static_cast<uint8_t>((next_ + 1) % window_);
  if (count_ < window_) {
    count_++;
  }
  if (count_ < window_) {
    last_mean_ = 0.0f;
    return false;
  }
  float sum = 0.0f;
  for (uint8_t i = 0; i < window_; i++) {
    sum += probs_[i];
  }
  last_mean_ = sum / window_;
  if (last_mean_ > cutoff_) {
    reset();
    return true;
  }
  return false;
}

void Detector::reset() {
  count_ = 0;
  next_ = 0;
}

void Agc::process(int16_t *pcm, size_t n) {
  int32_t peak = 0;
  for (size_t i = 0; i < n; i++) {
    const int32_t a = pcm[i] < 0 ? -static_cast<int32_t>(pcm[i]) : pcm[i];
    if (a > peak) {
      peak = a;
    }
  }
  const float p = static_cast<float>(peak);
  env_ = p > env_ * kRelease ? p : env_ * kRelease;
  float want = kMaxGain;
  if (env_ > 0.0f) {
    want = kTarget / env_;
    want = want < 1.0f ? 1.0f : (want > kMaxGain ? kMaxGain : want);
  }
  static const float kRise = std::pow(10.0f, kRiseDb / 20.0f);
  // Remontée lente (pas de pompage entre deux syllabes), descente immédiate :
  // la crête de CETTE trame est déjà dans env_, elle ne sature pas.
  const float up = gain_ * kRise;
  gain_ = up < want ? up : want;
  for (size_t i = 0; i < n; i++) {
    const long v = std::lround(static_cast<float>(pcm[i]) * gain_);
    pcm[i] = static_cast<int16_t>(v > 32767 ? 32767 : (v < -32768 ? -32768 : v));
  }
}

namespace {

struct JsonDeleter {
  void operator()(cJSON *j) const { cJSON_Delete(j); }
};

bool number(const cJSON *obj, const char *key, double *out) {
  const cJSON *v = cJSON_GetObjectItem(obj, key);
  if (!cJSON_IsNumber(v)) {
    return false;
  }
  *out = v->valuedouble;
  return true;
}

} // namespace

bool parse_manifest(const char *json, size_t len, Manifest *out) {
  if (json == nullptr || len == 0) {
    return false;
  }
  std::unique_ptr<cJSON, JsonDeleter> root(cJSON_ParseWithLength(json, len));
  if (!cJSON_IsObject(root.get())) {
    return false;
  }
  const cJSON *name = cJSON_GetObjectItem(root.get(), "wake_word");
  const cJSON *micro = cJSON_GetObjectItem(root.get(), "micro");
  if (!cJSON_IsString(name) || name->valuestring[0] == '\0' ||
      !cJSON_IsObject(micro)) {
    return false;
  }
  double cutoff, window, step, arena;
  if (!number(micro, "probability_cutoff", &cutoff) ||
      !number(micro, "sliding_window_size", &window) ||
      !number(micro, "feature_step_size", &step) ||
      !number(micro, "tensor_arena_size", &arena)) {
    return false;
  }
  // Le frontend est réglé sur un pas de 10 ms (wake_word_frontend.cpp) : un
  // modèle entraîné sur un autre pas recevrait des features qu'il ne connaît
  // pas.
  if (!(cutoff > 0.0 && cutoff < 1.0) || window < 1 ||
      window > Detector::kMaxWindow || step != 10 || arena < 1 ||
      arena > 1024 * 1024) {
    return false;
  }
  strncpy(out->wake_word, name->valuestring, sizeof out->wake_word - 1);
  out->wake_word[sizeof out->wake_word - 1] = '\0';
  out->cutoff = static_cast<float>(cutoff);
  out->window = static_cast<uint8_t>(window);
  out->step_ms = static_cast<uint8_t>(step);
  out->arena = static_cast<uint32_t>(arena);
  return true;
}

} // namespace ww_logic
