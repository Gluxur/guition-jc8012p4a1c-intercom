#pragma once

#include <cstddef>
#include <cstdint>

// Humeur du compagnon virtuel, importée de Home Assistant par l'API ESPHome :
// l'état du capteur donne l'humeur, ses attributs `message` et `reason` les
// textes. Toute la logique d'humeur vit côté HA ; ici on ne fait que relayer.
// La page animal lit snapshot() et surveille version() depuis son timer LVGL.
namespace pet {

// Emplacements de surveillance de l'API ESPHome (0 = portail).
inline constexpr uint8_t kSlotState = 1, kSlotMessage = 2, kSlotReason = 3;
inline constexpr size_t kTextMax = 96; // octets, NUL compris

// Lit l'entité en prefs et commence à la surveiller. À appeler une fois, après
// ha_api::init (le serveur d'API doit exister).
void init();

// Nouvelle entité depuis la page appareil HA (déjà validée, "" = aucune).
// Remet l'humeur à « content » et les textes à vide.
void set_entity(const char *normalized);

// Hook Config::on_ha_state, tâche du serveur.
void on_ha_state(const char *entity_id, const char *attribute, const char *state);

struct Snapshot {
  uint8_t mood;
  char message[kTextMax];
  char reason[kTextMax];
};

// Copie cohérente, depuis n'importe quelle tâche.
[[nodiscard]] Snapshot snapshot();

// Incrémenté à chaque changement visible dans snapshot().
[[nodiscard]] uint32_t version();

} // namespace pet
