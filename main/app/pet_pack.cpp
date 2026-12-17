#include "app/pet_pack.h"

#include "app/camera_session.h"
#include "app/pet_mood.h"
#include "app_config.h"
#include "sys/i18n.h"
#include "sys/mutex.h"

#include "esp_heap_caps.h"
#include "esp_log.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"
#include "freertos/task.h"

#include <cstdio>
#include <cstring>
#include <dirent.h>
#include <strings.h>
#include <sys/stat.h>

namespace pet_pack {

namespace {

const char *TAG = "pet_pack";

// Au-delà, ce n'est plus un pack de 30-60 images JPEG 640x640 : fichier
// corrompu ou étranger, on ne lui réserve pas la PSRAM.
constexpr size_t kMaxAnimBytes = 4u * 1024 * 1024;
constexpr size_t kMaxMetaBytes = 2048;
// Pendant un appel on ne touche pas à la SD : on re-teste à cette cadence.
constexpr TickType_t kBusyRetry = pdMS_TO_TICKS(500);
// Un .anim (jusqu'à 2 Mo) est lu par blocs : entre deux blocs on vérifie qu'un
// appel n'a pas commencé (contrôleur SDMMC partagé avec le Wi-Fi) et que
// l'humeur n'a pas changé. Un seul fread bloquerait ~100-300 ms sans recours.
constexpr size_t kReadChunk = 128 * 1024;

SemaphoreHandle_t s_mu = nullptr;
TaskHandle_t s_task = nullptr;

// Tout ce qui suit est protégé par s_mu.
struct Pending {
  bool has;
  char id[32];
  uint8_t mood;
};
Pending s_pending{};
Loaded s_ready{};
bool s_ready_valid = false;
Failure s_failure = Failure::kNone;
// Incrémenté par request() et cancel() : un chargement dont la génération a
// changé pendant la lecture est périmé et jeté sans être publié.
uint32_t s_gen = 0;

void free_buf(const uint8_t *p) { heap_caps_free(const_cast<uint8_t *>(p)); }

// Lecture d'un .anim à interrompre : génération attendue, et pourquoi on a
// lâché (appel en cours) pour que la boucle remette la demande en attente.
struct Abort {
  uint32_t gen;
  bool by_call;
};

// True s'il faut lâcher la lecture en cours.
bool should_abort(Abort *ab) {
  if (camera_session::active()) {
    ab->by_call = true;
    return true;
  }
  sys::MutexLock lk(s_mu);
  return ab->gen != s_gen;
}

// Sous s_mu.
void drop_ready_locked() {
  if (s_ready_valid) {
    free_buf(s_ready.data);
    s_ready = Loaded{};
    s_ready_valid = false;
  }
}

// Id de dossier sûr : jamais de séparateur ni de '.' en tête (l'id vient de
// la NVS ou de la liste, mais le chemin finit dans un fopen()).
bool valid_id(const char *id) {
  if (!id || !id[0] || id[0] == '.') {
    return false;
  }
  for (const char *c = id; *c; ++c) {
    if (*c == '/' || *c == '\\') {
      return false;
    }
  }
  return true;
}

// Lit tout `path` en PSRAM. nullptr si absent, trop gros, vide, lecture
// partielle ou interrompue (`ab` non nul). *len = taille lue.
uint8_t *read_file(const char *path, size_t max_bytes, size_t *len, Abort *ab = nullptr) {
  FILE *f = fopen(path, "rb");
  if (!f) {
    return nullptr;
  }
  uint8_t *buf = nullptr;
  do {
    if (fseek(f, 0, SEEK_END) != 0) break;
    const long sz = ftell(f);
    if (sz <= 0 || static_cast<size_t>(sz) > max_bytes) {
      if (sz > 0) ESP_LOGW(TAG, "%s refusé : %ld octets", path, sz);
      break;
    }
    if (fseek(f, 0, SEEK_SET) != 0) break;
    // 64 octets : alignement cache PSRAM, exigé pour tout tampon > 4 Ko.
    buf = static_cast<uint8_t *>(heap_caps_aligned_alloc(64, static_cast<size_t>(sz), MALLOC_CAP_SPIRAM));
    if (!buf) {
      ESP_LOGW(TAG, "PSRAM insuffisante pour %ld octets", sz);
      break;
    }
    size_t done = 0;
    const size_t total = static_cast<size_t>(sz);
    while (done < total) {
      if (ab && should_abort(ab)) {
        break;
      }
      const size_t n = (total - done < kReadChunk) ? total - done : kReadChunk;
      if (fread(buf + done, 1, n, f) != n) {
        break;
      }
      done += n;
    }
    if (done != total) {
      free_buf(buf);
      buf = nullptr;
      break;
    }
    *len = total;
  } while (false);
  fclose(f);
  return buf;
}

bool read_meta(const char *id, pet_pack_parse::Meta *m) {
  char path[96];
  snprintf(path, sizeof path, "%s/%s/pet.json", cfg::sd::kPetsDir, id);
  size_t len = 0;
  uint8_t *j = read_file(path, kMaxMetaBytes, &len);
  if (!j) {
    return false;
  }
  const bool ok = pet_pack_parse::meta(reinterpret_cast<const char *>(j), len, i18n::lang() == i18n::Lang::kFr, m);
  free_buf(j);
  return ok;
}

// Charge et valide <id>/<mood_name>.anim. Données non fiables : pet_anim::parse
// borne tout par `len` avant qu'on rende le tampon.
bool load_one(const char *id, const char *mood_name, Loaded *out, Abort *ab) {
  char path[112];
  snprintf(path, sizeof path, "%s/%s/%s.anim", cfg::sd::kPetsDir, id, mood_name);
  size_t len = 0;
  uint8_t *buf = read_file(path, kMaxAnimBytes, &len, ab);
  if (!buf) {
    return false;
  }
  pet_anim::Info info{};
  // Taille d'image = celle du pack (640, validée dans pet.json) : la page
  // décode dans des tampons de cette taille avec ce stride.
  if (!pet_anim::parse(buf, len, &info) || info.width != out->meta.size || info.height != out->meta.size) {
    ESP_LOGW(TAG, "%s corrompu", path);
    free_buf(buf);
    return false;
  }
  out->data = buf;
  out->len = len;
  out->info = info;
  return true;
}

void loader_task(void *) {
  for (;;) {
    ulTaskNotifyTake(pdTRUE, portMAX_DELAY);
    for (;;) {
      Pending req{};
      uint32_t gen = 0;
      {
        sys::MutexLock lk(s_mu);
        if (!s_pending.has) {
          break;
        }
        // Appel en cours : aucune IO SD. La demande reste en attente et on
        // retente plus tard ; si l'appel dure, la page ne l'affiche de toute
        // façon pas.
        if (!camera_session::active()) {
          req = s_pending;
          s_pending.has = false;
        }
        gen = s_gen;
      }
      if (!req.has) {
        vTaskDelay(kBusyRetry);
        continue;
      }

      const int64_t t0 = esp_timer_get_time();
      Loaded res{};
      res.mood = req.mood;
      Abort ab{gen, false};
      // Id vide OU périmé (pack retiré de la carte depuis le choix enregistré
      // dans Configuration) : premier pack de la carte, sinon la page afficherait
      // « aucun pack » alors que la carte en contient.
      bool ok = req.id[0] && read_meta(req.id, &res.meta);
      bool have_pack = false;
      if (!ok && !camera_session::active()) {
        Entry pets[kMaxPets];
        if (list(pets, kMaxPets) > 0) {
          snprintf(req.id, sizeof req.id, "%s", pets[0].id);
          ok = read_meta(req.id, &res.meta);
        }
      }
      have_pack = ok;
      if (ok) {
        ok = !camera_session::active() && load_one(req.id, pet_mood::kIds[req.mood], &res, &ab);
        if (!ok && !ab.by_call && req.mood != pet_mood::kContent && !camera_session::active()) {
          ok = load_one(req.id, pet_mood::kIds[pet_mood::kContent], &res, &ab);
          res.fallback = ok;
        }
      }

      sys::MutexLock lk(s_mu);
      if (gen != s_gen) {
        // Une demande plus récente (ou cancel) est arrivée pendant la lecture.
        if (ok) free_buf(res.data);
      } else if (!ok && (ab.by_call || camera_session::active())) {
        // Appel arrivé pendant la lecture : ce n'est pas un échec du pack. La
        // demande repart en attente (sans écraser une plus récente) et sera
        // relue après l'appel.
        if (!s_pending.has) {
          s_pending = req;
          s_pending.has = true;
        }
      } else if (ok) {
        // Une ligne par chargement (pas par image) : la durée de lecture SD est
        // la mesure qui dit si une humeur change à temps.
        ESP_LOGI(TAG, "%s/%s : %u Ko, %u images, %lld ms%s", req.id, pet_mood::kIds[res.mood],
                 static_cast<unsigned>(res.len / 1024), static_cast<unsigned>(res.info.frame_count),
                 static_cast<long long>((esp_timer_get_time() - t0) / 1000), res.fallback ? " (repli content)" : "");
        drop_ready_locked();
        s_ready = res;
        s_ready_valid = true;
      } else {
        s_failure = have_pack ? Failure::kNoAnim : Failure::kNoPack;
        ESP_LOGW(TAG, "%s/%s : aucune animation", req.id[0] ? req.id : "(aucun pack)", pet_mood::kIds[req.mood]);
      }
    }
  }
}

} // namespace

size_t list(Entry *out, size_t max) {
  if (!out || max == 0) {
    return 0;
  }
  DIR *dir = opendir(cfg::sd::kPetsDir);
  if (!dir) {
    return 0; // pas de carte ou pas de dossier pets : liste vide
  }
  size_t n = 0;
  struct dirent *ent = nullptr;
  while ((ent = readdir(dir)) != nullptr && n < max) {
    // '.' en tête : « ._id » semés par macOS, ".", "..".
    if (!valid_id(ent->d_name) || strlen(ent->d_name) >= sizeof out[0].id) {
      continue;
    }
    pet_pack_parse::Meta m{};
    if (!read_meta(ent->d_name, &m)) {
      continue;
    }
    size_t i = n;
    while (i > 0 && strcasecmp(out[i - 1].id, ent->d_name) > 0) {
      out[i] = out[i - 1];
      i--;
    }
    snprintf(out[i].id, sizeof out[i].id, "%s", ent->d_name);
    snprintf(out[i].name, sizeof out[i].name, "%s", m.name);
    n++;
  }
  closedir(dir);
  return n;
}

void init() {
  if (s_task) {
    return;
  }
  s_mu = xSemaphoreCreateMutex();
  if (!s_mu) {
    ESP_LOGE(TAG, "mutex impossible");
    return;
  }
  // Cœur 1, priorité 3 : sous LVGL, la SD ne doit jamais retarder le dessin.
  if (xTaskCreatePinnedToCore(loader_task, "pet_pack", 8192, nullptr, 3, &s_task, 1) != pdPASS) {
    ESP_LOGE(TAG, "tâche impossible");
    s_task = nullptr;
  }
}

void request(const char *pet_id, uint8_t mood) {
  if (!s_task || !pet_id || (pet_id[0] && !valid_id(pet_id)) || strlen(pet_id) >= sizeof s_pending.id ||
      mood >= pet_mood::kCount) {
    return;
  }
  {
    sys::MutexLock lk(s_mu);
    s_pending.has = true;
    snprintf(s_pending.id, sizeof s_pending.id, "%s", pet_id);
    s_pending.mood = mood;
    s_gen++;
    s_failure = Failure::kNone;
    drop_ready_locked(); // périmé : il répondait à une demande plus ancienne
  }
  xTaskNotifyGive(s_task);
}

bool take(Loaded *out) {
  if (!s_mu || !out) {
    return false;
  }
  sys::MutexLock lk(s_mu);
  if (!s_ready_valid) {
    return false;
  }
  *out = s_ready;
  s_ready = Loaded{};
  s_ready_valid = false;
  return true;
}

Failure failure() {
  if (!s_mu) {
    return Failure::kNone;
  }
  sys::MutexLock lk(s_mu);
  return s_failure;
}

void release(const uint8_t *data) {
  if (data) {
    free_buf(data);
  }
}

void cancel() {
  if (!s_mu) {
    return;
  }
  sys::MutexLock lk(s_mu);
  s_pending.has = false;
  s_gen++;
  s_failure = Failure::kNone;
  drop_ready_locked();
}

} // namespace pet_pack
