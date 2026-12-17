#include "pet.h"

#include <atomic>
#include <cstdio>
#include <cstring>

#include "esp_log.h"
#include "freertos/FreeRTOS.h"

#include "app/ha_entity_id.h"
#include "app/pet_mood.h"
#include "net/esphome_api.h"
#include "sys/prefs.h"

namespace pet {
namespace {

constexpr const char *TAG = "pet";

// Écrit par la tâche de l'API (set_entity) et la tâche serveur (on_ha_state),
// lu par la tâche LVGL : copie sous spinlock, les textes ne tiennent pas dans
// un mot machine. Aucun appel bloquant à l'intérieur.
char s_id[ha_entity_id::kMax] = {};
Snapshot s_snap = {pet_mood::kContent, {0}, {0}};
portMUX_TYPE s_mux = portMUX_INITIALIZER_UNLOCKED;
std::atomic<uint32_t> s_version{0};

void bump() { s_version.fetch_add(1); }

void copy_id(char *out, size_t cap) {
  char tmp[ha_entity_id::kMax];
  taskENTER_CRITICAL(&s_mux);
  memcpy(tmp, s_id, sizeof tmp);
  taskEXIT_CRITICAL(&s_mux);
  snprintf(out, cap, "%s", tmp);
}

// Les trois valeurs surveillées de la même entité : l'état et deux attributs.
void watch(const char *id) {
  esphome_api::watch_ha_state(kSlotState, id);
  esphome_api::watch_ha_state(kSlotMessage, id, "message");
  esphome_api::watch_ha_state(kSlotReason, id, "reason");
}

} // namespace

void init() {
  char id[ha_entity_id::kMax];
  prefs::ha_entity(prefs::HaEntity::kPetMood, id, sizeof id);
  set_entity(id);
}

void set_entity(const char *normalized) {
  char copy[ha_entity_id::kMax];
  snprintf(copy, sizeof copy, "%s", normalized != nullptr ? normalized : "");
  taskENTER_CRITICAL(&s_mux);
  memcpy(s_id, copy, sizeof copy);
  // Les valeurs de l'ancienne entité ne disent rien de la nouvelle.
  s_snap.mood = pet_mood::kContent;
  s_snap.message[0] = '\0';
  s_snap.reason[0] = '\0';
  taskEXIT_CRITICAL(&s_mux);
  watch(copy);
  ESP_LOGI(TAG, "entité humeur : %s", copy[0] ? copy : "(aucune)");
  bump();
}

void on_ha_state(const char *entity_id, const char *attribute, const char *state) {
  char id[ha_entity_id::kMax];
  copy_id(id, sizeof id);
  const pet_mood::Field f = pet_mood::classify(id, entity_id, attribute);
  if (f == pet_mood::Field::kOther) {
    return;
  }
  // Copie hors verrou : copy_utf8 boucle, le spinlock reste court.
  char text[kTextMax] = {};
  uint8_t mood = pet_mood::kContent;
  if (f == pet_mood::Field::kState) {
    mood = pet_mood::parse(state);
  } else {
    pet_mood::copy_attr(state, text, sizeof text);
  }
  bool changed = false;
  taskENTER_CRITICAL(&s_mux);
  if (f == pet_mood::Field::kState) {
    changed = s_snap.mood != mood;
    s_snap.mood = mood;
  } else {
    char *dst = f == pet_mood::Field::kMessage ? s_snap.message : s_snap.reason;
    changed = strcmp(dst, text) != 0;
    memcpy(dst, text, sizeof text);
  }
  taskEXIT_CRITICAL(&s_mux);
  if (changed) {
    bump();
  }
}

Snapshot snapshot() {
  Snapshot out;
  taskENTER_CRITICAL(&s_mux);
  out = s_snap;
  taskEXIT_CRITICAL(&s_mux);
  return out;
}

uint32_t version() { return s_version.load(); }

} // namespace pet
