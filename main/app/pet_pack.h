#pragma once

#include "app/pet_anim.h"
#include "app/pet_pack_parse.h"

#include <cstddef>
#include <cstdint>

// Accès aux packs d'animation du compagnon sur la carte SD :
// /sdcard/pets/<id>/pet.json + <id>/<humeur>.anim.
//
// Couche IO (la logique pure vit dans pet_pack_parse et pet_anim). Un seul
// fichier est lu à la fois, par UNE tâche : les changements d'humeur de HA
// peuvent arriver plusieurs fois par seconde, seule la dernière demande est
// servie. Le fichier est lu d'un bloc en PSRAM (pas de streaming) : même raison
// que ringtone_sd, le contrôleur SDMMC est partagé avec le Wi-Fi.
namespace pet_pack {

inline constexpr size_t kMaxPets = 16;

struct Entry {
  char id[32];
  char name[48];
};

// Dossiers de /sdcard/pets ayant un pet.json valide, triés par id. Nom dans la
// langue courante. Liste vide si carte absente ou dossier absent.
size_t list(Entry *out, size_t max);

// Crée la tâche de chargement. Après sd_log::start() (carte montée).
void init();

// Demande <pet>/<mood>.anim (repli : content.anim). Seule la dernière demande
// est servie : les précédentes, pas encore commencées, sont abandonnées, et un
// résultat déjà prêt mais jamais pris est libéré (il est périmé).
// pet_id "" = premier pack de list(), résolu par la tâche de chargement : la
// page qui demande tourne dans la tâche LVGL, qui ne lit pas la carte.
void request(const char *pet_id, uint8_t mood);

struct Loaded {
  const uint8_t *data;
  size_t len;
  pet_anim::Info info;
  pet_pack_parse::Meta meta;
  uint8_t mood;
  bool fallback; // true : content.anim servi à la place de l'humeur demandée
};

// Prend la propriété du dernier chargement terminé. False si aucun (rien de
// prêt, ou échec : le fichier et son repli sont absents ou corrompus).
[[nodiscard]] bool take(Loaded *out);

// Pourquoi la dernière demande s'est terminée sans animation. kNoPack : carte
// ou dossier absent, pet.json illisible. kNoAnim : le pack existe mais
// l'humeur ET content.anim sont absents ou corrompus. Remis à kNone par
// request() et cancel().
enum class Failure : uint8_t { kNone, kNoPack, kNoAnim };
[[nodiscard]] Failure failure();

// Libère un tampon rendu par take().
void release(const uint8_t *data);

// Abandonne la demande en attente, libère le résultat prêt, et fait jeter le
// chargement en cours à son terme.
void cancel();

} // namespace pet_pack
