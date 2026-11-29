#include "app/wake_word.h"

#include <cstdio>
#include <cstring>
#include <memory>
#include <new>

#include "app/wake_word_frontend.h"
#include "app/wake_word_logic.h"
#include "esp_heap_caps.h"
#include "esp_log.h"
#include "esp_timer.h"
#include "tensorflow/lite/micro/micro_allocator.h"
#include "tensorflow/lite/micro/micro_interpreter.h"
#include "tensorflow/lite/micro/micro_mutable_op_resolver.h"
#include "tensorflow/lite/micro/micro_resource_variable.h"

// Modèle intégré (main/models, Apache-2.0, cf. main/models/NOTICE).
extern const uint8_t _binary_alexa_tflite_start[] asm("_binary_alexa_tflite_start");
extern const uint8_t _binary_alexa_tflite_end[] asm("_binary_alexa_tflite_end");
extern const uint8_t _binary_alexa_json_start[] asm("_binary_alexa_json_start");
extern const uint8_t _binary_alexa_json_end[] asm("_binary_alexa_json_end");

namespace wake_word {
namespace {

constexpr const char *TAG = "ww";
constexpr const char *kSdModel = "/sdcard/wakeword/model.tflite";
constexpr const char *kSdManifest = "/sdcard/wakeword/model.json";
// Un modèle microWakeWord fait ~50-100 Ko : au-delà, ce n'est pas un modèle
// de wake word, inutile de le charger en PSRAM.
constexpr size_t kMaxModelBytes = 512 * 1024;
constexpr size_t kMaxManifestBytes = 4096;
// Variables d'état des modèles streaming (VarHandle/AssignVariable) : une
// par couche à mémoire, une vingtaine au plus pour les modèles v2.
constexpr int kResourceVariables = 20;
constexpr size_t kVarArenaBytes = 4096;
constexpr uint32_t kFeatures = 40; // canaux du frontend (wake_word_frontend)

struct CapsDeleter {
  void operator()(void *p) const { heap_caps_free(p); }
};
using CapsBuf = std::unique_ptr<uint8_t, CapsDeleter>;

CapsBuf psram(size_t n) {
  // 16 octets suffisent à TFLM ; 64 = ligne de cache, sans surcoût réel.
  return CapsBuf(static_cast<uint8_t *>(
      heap_caps_aligned_alloc(64, n, MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT)));
}

// Les 20 opérations des modèles microWakeWord streaming.
using Resolver = tflite::MicroMutableOpResolver<20>;
bool register_ops(Resolver &r) {
  return r.AddCallOnce() == kTfLiteOk && r.AddVarHandle() == kTfLiteOk &&
         r.AddReshape() == kTfLiteOk && r.AddReadVariable() == kTfLiteOk &&
         r.AddStridedSlice() == kTfLiteOk &&
         r.AddConcatenation() == kTfLiteOk &&
         r.AddAssignVariable() == kTfLiteOk && r.AddConv2D() == kTfLiteOk &&
         r.AddMul() == kTfLiteOk && r.AddAdd() == kTfLiteOk &&
         r.AddMean() == kTfLiteOk && r.AddFullyConnected() == kTfLiteOk &&
         r.AddLogistic() == kTfLiteOk && r.AddQuantize() == kTfLiteOk &&
         r.AddDepthwiseConv2D() == kTfLiteOk &&
         r.AddAveragePool2D() == kTfLiteOk && r.AddMaxPool2D() == kTfLiteOk &&
         r.AddPad() == kTfLiteOk && r.AddPack() == kTfLiteOk &&
         r.AddSplitV() == kTfLiteOk;
}

struct Engine {
  ww_logic::Manifest manifest{};
  CapsBuf model;      // copie alignée (flatbuffer), PSRAM
  CapsBuf arena;      // tenseurs
  CapsBuf var_arena;  // variables d'état du modèle streaming
  Resolver resolver;
  tflite::MicroAllocator *var_alloc = nullptr; // dans var_arena
  tflite::MicroResourceVariables *vars = nullptr;
  std::unique_ptr<tflite::MicroInterpreter> interp;
  TfLiteTensor *in = nullptr;
  TfLiteTensor *out = nullptr;
  uint32_t stride = 0; // trames de features par inférence
  uint32_t filled = 0;
  FrontendState frontend{};
  bool frontend_ok = false;
  std::unique_ptr<ww_logic::Detector> detector;
  // Gain avant le modèle seulement ; gardé d'une écoute à l'autre (il suit le
  // niveau de la pièce, le remettre à 1 ferait rater le premier mot).
  ww_logic::Agc agc;
  int16_t scratch[512];
  Stats stats{};
  uint64_t sum_us = 0;
};

Engine *s_e = nullptr;

// Fichier entier en PSRAM, ou nullptr (absent, vide, trop gros).
CapsBuf read_file(const char *path, size_t max, size_t *len) {
  FILE *f = fopen(path, "rb");
  if (f == nullptr) {
    return nullptr;
  }
  CapsBuf buf;
  if (fseek(f, 0, SEEK_END) == 0) {
    const long n = ftell(f);
    if (n > 0 && static_cast<size_t>(n) <= max && fseek(f, 0, SEEK_SET) == 0) {
      buf = psram(static_cast<size_t>(n));
      if (buf && fread(buf.get(), 1, static_cast<size_t>(n), f) ==
                     static_cast<size_t>(n)) {
        *len = static_cast<size_t>(n);
      } else {
        buf.reset();
      }
    }
  }
  fclose(f);
  return buf;
}

// Modèle de la carte SD s'il est complet et que son manifeste est valide,
// sinon le modèle intégré.
bool load_model(Engine &e) {
  size_t mlen = 0;
  size_t jlen = 0;
  CapsBuf json = read_file(kSdManifest, kMaxManifestBytes, &jlen);
  if (json) {
    CapsBuf model = read_file(kSdModel, kMaxModelBytes, &mlen);
    if (model && ww_logic::parse_manifest(
                     reinterpret_cast<const char *>(json.get()), jlen,
                     &e.manifest)) {
      ESP_LOGI(TAG, "modèle de la carte SD : \"%s\" (%u octets)",
               e.manifest.wake_word, static_cast<unsigned>(mlen));
      e.model = std::move(model);
      return true;
    }
    ESP_LOGW(TAG, "modèle de la carte SD ignoré (absent ou manifeste invalide)");
  }
  const size_t bjson = _binary_alexa_json_end - _binary_alexa_json_start;
  if (!ww_logic::parse_manifest(
          reinterpret_cast<const char *>(_binary_alexa_json_start), bjson,
          &e.manifest)) {
    ESP_LOGE(TAG, "manifeste intégré invalide");
    return false;
  }
  // Copie : EMBED_FILES ne garantit aucun alignement, le flatbuffer en veut un.
  mlen = _binary_alexa_tflite_end - _binary_alexa_tflite_start;
  e.model = psram(mlen);
  if (!e.model) {
    return false;
  }
  memcpy(e.model.get(), _binary_alexa_tflite_start, mlen);
  ESP_LOGI(TAG, "modèle intégré : \"%s\"", e.manifest.wake_word);
  return true;
}

// Interpréteur sur une arène de `size` octets ; false si elle ne suffit pas.
bool build_interpreter(Engine &e, size_t size) {
  e.interp.reset();
  e.arena = psram(size);
  e.var_arena = psram(kVarArenaBytes);
  if (!e.arena || !e.var_arena) {
    return false;
  }
  e.var_alloc = tflite::MicroAllocator::Create(e.var_arena.get(), kVarArenaBytes);
  if (e.var_alloc == nullptr) {
    return false;
  }
  e.vars = tflite::MicroResourceVariables::Create(e.var_alloc, kResourceVariables);
  if (e.vars == nullptr) {
    return false;
  }
  const tflite::Model *model = tflite::GetModel(e.model.get());
  e.interp.reset(new (std::nothrow) tflite::MicroInterpreter(
      model, e.resolver, e.arena.get(), size, e.vars));
  return e.interp && e.interp->AllocateTensors() == kTfLiteOk;
}

bool check_tensors(Engine &e) {
  e.in = e.interp->input(0);
  e.out = e.interp->output(0);
  if (e.in == nullptr || e.out == nullptr || e.in->type != kTfLiteInt8 ||
      e.out->type != kTfLiteUInt8 || e.in->dims == nullptr ||
      e.in->dims->size != 3 || e.in->dims->data[2] != static_cast<int>(kFeatures) ||
      e.in->dims->data[1] < 1) {
    ESP_LOGE(TAG, "tenseurs inattendus : pas un modèle microWakeWord v2");
    return false;
  }
  e.stride = static_cast<uint32_t>(e.in->dims->data[1]);
  return true;
}

// Échantillons après gain -> features -> inférences. true = mot détecté.
bool feed(Engine &e, const int16_t *pcm, size_t n) {
  bool detected = false;
  while (n > 0) {
    size_t used = 0;
    const FrontendOutput o = FrontendProcessSamples(&e.frontend, pcm, n, &used);
    pcm += used;
    n -= used;
    if (o.size != kFeatures) {
      if (used == 0) {
        break; // ne devrait pas arriver : le frontend consomme toujours
      }
      continue;
    }
    int8_t *dst = e.in->data.int8 + e.filled * kFeatures;
    for (uint32_t i = 0; i < kFeatures; i++) {
      dst[i] = ww_logic::quantize(o.values[i], e.in->params.scale,
                                  e.in->params.zero_point);
    }
    if (++e.filled < e.stride) {
      continue;
    }
    e.filled = 0;
    const int64_t t0 = esp_timer_get_time();
    if (e.interp->Invoke() != kTfLiteOk) {
      continue;
    }
    const uint32_t us = static_cast<uint32_t>(esp_timer_get_time() - t0);
    e.stats.inferences++;
    e.sum_us += us;
    if (us > e.stats.max_us) {
      e.stats.max_us = us;
    }
    const float p = ww_logic::dequantize(
        e.out->data.uint8[0], e.out->params.scale, e.out->params.zero_point);
    const bool hit = e.detector->push(p);
    if (e.detector->last_mean() > e.stats.best) {
      e.stats.best = e.detector->last_mean();
    }
    if (hit) {
      ESP_LOGI(TAG, "\"%s\" détecté (score %.2f)", e.manifest.wake_word,
               static_cast<double>(e.detector->last_mean()));
      detected = true;
    }
  }
  return detected;
}

} // namespace

bool init() {
  if (s_e != nullptr) {
    return true;
  }
  std::unique_ptr<Engine> e(new (std::nothrow) Engine);
  if (!e || !register_ops(e->resolver) || !load_model(*e)) {
    ESP_LOGE(TAG, "wake word local indisponible");
    return false;
  }
  // L'arène annoncée par le manifeste est mesurée sur une autre cible : on
  // laisse de la marge si elle ne suffit pas ici.
  const size_t base = e->manifest.arena;
  bool ok = false;
  for (const size_t size : {base, base + base / 2, base * 2}) {
    if (build_interpreter(*e, size)) {
      ESP_LOGI(TAG, "arène %u octets (%u utilisés)", static_cast<unsigned>(size),
               static_cast<unsigned>(e->interp->arena_used_bytes()));
      ok = true;
      break;
    }
  }
  if (!ok || !check_tensors(*e)) {
    ESP_LOGE(TAG, "interpréteur non alloué : wake word local indisponible");
    return false;
  }
  FrontendConfig cfg;
  ww_frontend::fill_config(&cfg);
  if (!FrontendPopulateState(&cfg, &e->frontend, 16000)) {
    ESP_LOGE(TAG, "frontend non alloué : wake word local indisponible");
    return false;
  }
  e->frontend_ok = true;
  e->detector.reset(new (std::nothrow)
                        ww_logic::Detector(e->manifest.cutoff, e->manifest.window));
  if (!e->detector) {
    FrontendFreeStateContents(&e->frontend);
    return false;
  }
  ESP_LOGI(TAG, "\"%s\" prêt : seuil %.2f, fenêtre %u, %u trames par inférence",
           e->manifest.wake_word, static_cast<double>(e->manifest.cutoff),
           e->manifest.window, static_cast<unsigned>(e->stride));
  s_e = e.release(); // vit jusqu'au reboot
  return true;
}

bool ready() { return s_e != nullptr; }

const char *phrase() { return s_e != nullptr ? s_e->manifest.wake_word : ""; }

void reset() {
  if (s_e == nullptr) {
    return;
  }
  FrontendReset(&s_e->frontend);
  // Remet à zéro les variables d'état du modèle streaming (MicroResourceVariables).
  s_e->interp->Reset();
  s_e->filled = 0;
  s_e->detector->reset();
}

bool process(const int16_t *in, size_t total) {
  if (s_e == nullptr) {
    return false;
  }
  Engine &e = *s_e;
  bool detected = false;
  while (total > 0) {
    size_t n = total < sizeof e.scratch / sizeof e.scratch[0]
                   ? total
                   : sizeof e.scratch / sizeof e.scratch[0];
    memcpy(e.scratch, in, n * sizeof *in);
    in += n;
    total -= n;
    e.agc.process(e.scratch, n);
    if (feed(e, e.scratch, n)) {
      detected = true;
    }
  }
  return detected;
}

float score() { return s_e != nullptr ? s_e->detector->last_mean() : 0.0f; }

Stats take_stats() {
  if (s_e == nullptr) {
    return {};
  }
  Stats s = s_e->stats;
  s.avg_us = s.inferences > 0
                 ? static_cast<uint32_t>(s_e->sum_us / s.inferences)
                 : 0;
  s_e->stats = {};
  s_e->sum_us = 0;
  return s;
}

} // namespace wake_word
