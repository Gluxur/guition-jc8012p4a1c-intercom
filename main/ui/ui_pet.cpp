#include "ui_pet.h"

#include "ui.h"

#include "app/camera_session.h"
#include "app/pet.h"
#include "app/pet_demo.h"
#include "app/pet_anim.h"
#include "app/pet_mood.h"
#include "app/pet_pack.h"
#include "app/video_mjpeg.h"
#include "bsp.h"
#include "esp_log.h"
#include "esp_random.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "lvgl.h"
#include "sys/i18n.h"
#include "sys/prefs.h"
#include "theme.h"

#include <atomic>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <ctime>

using i18n::Str;

LV_FONT_DECLARE(montserrat_fr_24);
LV_FONT_DECLARE(montserrat_fr_36);
LV_FONT_DECLARE(montserrat_fr_64);

namespace ui_pet {

namespace {

const char *TAG = "ui_pet";

// 15 images/s : la cadence des packs (pet.json impose fps = 15).
constexpr uint32_t kFramePeriodMs = 66;
constexpr int32_t kSize = 640;
constexpr size_t kFrameBytes = static_cast<size_t>(kSize) * kSize * 2; // RGB565

// Les 40 lignes par défaut sont des clés consécutives : l'index d'humeur s'y
// ajoute directement.
static_assert(static_cast<uint16_t>(Str::kPetMood39) - static_cast<uint16_t>(Str::kPetMood0) ==
                  pet_mood::kCount - 1,
              "kPetMood0..39 doivent se suivre dans i18n::Str");

// Encre sur la bulle (toujours blanche) : lisible quel que soit le pack.
constexpr uint32_t kBubbleBg = 0xFFFFFF;
constexpr uint32_t kBubbleInk = 0x1B2130;

lv_obj_t *s_scr = nullptr;
lv_obj_t *s_img = nullptr;
lv_obj_t *s_clock = nullptr;
lv_obj_t *s_date = nullptr;
lv_obj_t *s_col = nullptr; // heure, date, bulle, raison
lv_obj_t *s_bubble_lbl = nullptr;
lv_obj_t *s_reason = nullptr;
lv_obj_t *s_no_pack = nullptr;
lv_timer_t *s_timer = nullptr;

// Double tampon : on décode dans celui que l'image ne montre pas. Alloués à
// l'ouverture, rendus à la fermeture : ~1,6 Mo de PSRAM qui reviennent à la
// session vidéo quand la page n'est pas affichée.
uint8_t *s_buf[2] = {nullptr, nullptr};
size_t s_cap[2] = {0, 0};
lv_image_dsc_t s_dsc[2];
int s_back = 0;

pet_pack::Loaded s_anim{};
bool s_has_anim = false;
uint16_t s_frame = 0;
uint32_t s_version = 0;
int s_shown_min = -1;
int s_shown_yday = -1;
// Fond de la page : celui du dernier pack montré (les images JPEG n'ont pas
// d'alpha, elles sont dessinées sur cette couleur exacte). Gardé d'une
// ouverture à l'autre pour ne pas clignoter le temps du chargement.
uint32_t s_bg = 0;
// Le fond est relu dans la première image décodée de chaque animation, pas
// pris tel quel dans pet.json : le CSC du DMA2D convertit en BT.601 « plage
// limitée » alors que le JPEG est en plage pleine, les sombres sortent plus
// sombres. Mesuré 2026-12-17 : #1b2130 décodé (8,20,32) — un carré visible
// autour du personnage si le fond de page restait à la valeur du pack.
bool s_bg_pending = false;

// Démo : tous les animaux de la carte, toutes leurs humeurs, au hasard. Les
// variables sans atomic ne sont touchées que par la tâche LVGL.
lv_obj_t *s_demo_lbl = nullptr;
bool s_demo = false;
bool s_demo_waiting = false; // une animation de la démo est en chargement
// Échecs de chargement d'affilée : au-delà, la carte est illisible et la démo
// s'arrête au lieu de relire la SD en boucle.
uint8_t s_demo_fails = 0;
constexpr uint8_t kDemoMaxFails = 8;
pet_demo::Deck s_deck;
char s_demo_ids[pet_pack::kMaxPets][sizeof(pet_pack::Entry::id)] = {};
size_t s_demo_n = 0;
// La liste des packs lit la SD : jamais dans la tâche LVGL. La tâche de
// balayage remplit s_scan_* puis lève s_scan_ready ; la page recopie.
pet_pack::Entry s_scan_buf[pet_pack::kMaxPets];
size_t s_scan_n = 0;
std::atomic<bool> s_scan_ready{false};
std::atomic<bool> s_scanning{false};

// Clair ou sombre selon la luminance du fond du pack : l'heure et la date sont
// posées directement dessus.
uint32_t ink_for(uint32_t bg) {
  const uint32_t r = (bg >> 16) & 0xFF, g = (bg >> 8) & 0xFF, b = bg & 0xFF;
  return (r * 299 + g * 587 + b * 114) / 1000 > 140 ? 0x1B2130 : 0xF5F5F5;
}

void apply_bg_locked(uint32_t bg) {
  s_bg = bg;
  lv_obj_set_style_bg_color(s_scr, lv_color_hex(bg), 0);
  const lv_color_t ink = lv_color_hex(ink_for(bg));
  lv_obj_set_style_text_color(s_clock, ink, 0);
  lv_obj_set_style_text_color(s_date, ink, 0);
  lv_obj_set_style_text_color(s_reason, ink, 0);
  lv_obj_set_style_text_color(s_no_pack, ink, 0);
}

void init_dsc(lv_image_dsc_t &d, uint8_t *data) {
  std::memset(&d, 0, sizeof d);
  d.header.magic = LV_IMAGE_HEADER_MAGIC;
  d.header.cf = LV_COLOR_FORMAT_RGB565;
  d.header.w = kSize;
  d.header.h = kSize;
  d.header.stride = kSize * 2;
  d.data_size = kFrameBytes;
  d.data = data;
}

void free_buffers_locked() {
  // L'image ne doit plus pointer sur un tampon rendu.
  lv_image_set_src(s_img, nullptr);
  for (int i = 0; i < 2; ++i) {
    video_mjpeg::free_frame(s_buf[i]);
    s_buf[i] = nullptr;
    s_cap[i] = 0;
  }
}

bool alloc_buffers() {
  for (int i = 0; i < 2; ++i) {
    s_buf[i] = video_mjpeg::alloc_frame(kFrameBytes, &s_cap[i]);
    if (!s_buf[i]) {
      ESP_LOGE(TAG, "PSRAM insuffisante pour l'image %d", i);
      return false;
    }
    init_dsc(s_dsc[i], s_buf[i]);
  }
  s_back = 0;
  return true;
}

void drop_anim() {
  if (s_has_anim) {
    pet_pack::release(s_anim.data);
    s_anim = pet_pack::Loaded{};
    s_has_anim = false;
  }
}

void update_clock_locked() {
  const time_t now = time(nullptr);
  struct tm t;
  localtime_r(&now, &t);
  if (t.tm_year < 124) { // pas encore de SNTP : epoch 1970
    lv_label_set_text(s_clock, "--:--");
    lv_label_set_text(s_date, "");
    s_shown_min = -1;
    s_shown_yday = -1;
    return;
  }
  const int min = t.tm_hour * 60 + t.tm_min;
  if (min != s_shown_min) {
    s_shown_min = min;
    lv_label_set_text_fmt(s_clock, "%02d:%02d", t.tm_hour, t.tm_min);
  }
  if (t.tm_yday != s_shown_yday) {
    s_shown_yday = t.tm_yday;
    if (i18n::month_before_day()) {
      lv_label_set_text_fmt(s_date, "%s, %s %d", i18n::weekday_long(t.tm_wday), i18n::month_long(t.tm_mon),
                            t.tm_mday);
    } else {
      lv_label_set_text_fmt(s_date, "%s %d %s", i18n::weekday_long(t.tm_wday), t.tm_mday,
                            i18n::month_long(t.tm_mon));
    }
  }
}

void update_texts_locked(const pet::Snapshot &snap) {
  const uint8_t mood = snap.mood < pet_mood::kCount ? snap.mood : pet_mood::kContent;
  const char *line =
      snap.message[0] ? snap.message
                      : i18n::t(static_cast<Str>(static_cast<uint16_t>(Str::kPetMood0) + mood));
  lv_label_set_text(s_bubble_lbl, line);
  lv_label_set_text(s_reason, snap.reason);
  if (snap.reason[0]) {
    lv_obj_remove_flag(s_reason, LV_OBJ_FLAG_HIDDEN);
  } else {
    lv_obj_add_flag(s_reason, LV_OBJ_FLAG_HIDDEN);
  }
}

// prefs::pet_id() relu à chaque demande : un changement dans Configuration
// vaut au prochain changement d'humeur ou à la prochaine ouverture.
void request_mood(uint8_t mood) { pet_pack::request(prefs::pet_id(), mood); }

void set_demo_label_locked() {
  lv_label_set_text_fmt(s_demo_lbl, "%s  %s", s_demo ? LV_SYMBOL_STOP : LV_SYMBOL_PLAY,
                        i18n::t(s_demo ? Str::kPetDemoStop : Str::kPetDemo));
}

void demo_advance_locked() {
  uint8_t pet = 0, mood = 0;
  if (s_demo_n == 0 || !s_deck.next(&pet, &mood) || pet >= s_demo_n) {
    return;
  }
  pet_pack::request(s_demo_ids[pet], mood);
  s_demo_waiting = true;
}

void demo_scan_task(void *) {
  size_t n = 0;
  if (!camera_session::active()) {
    n = pet_pack::list(s_scan_buf, pet_pack::kMaxPets);
  }
  s_scan_n = n;
  s_scan_ready.store(true, std::memory_order_release);
  s_scanning.store(false, std::memory_order_release);
  vTaskDelete(nullptr);
}

// Retour à l'humeur HA et à l'animal choisi dans Configuration : rien de la
// démo n'est enregistré.
void stop_demo_locked() {
  if (!s_demo) {
    return;
  }
  s_demo = false;
  s_demo_waiting = false;
  set_demo_label_locked();
  s_version = pet::version();
  const pet::Snapshot snap = pet::snapshot();
  update_texts_locked(snap);
  request_mood(snap.mood);
}

void start_demo_locked() {
  s_demo = true;
  s_demo_waiting = false;
  s_demo_fails = 0;
  s_demo_n = 0;
  set_demo_label_locked();
  if (s_scanning.exchange(true, std::memory_order_acq_rel)) {
    return; // balayage déjà en vol : son résultat servira
  }
  s_scan_ready.store(false, std::memory_order_relaxed);
  // Cœur 0, priorité basse, 8 Ko : FATFS (cf. pet_scan de Configuration).
  if (xTaskCreatePinnedToCore(demo_scan_task, "pet_demo", 8192, nullptr, 1, nullptr, 0) != pdPASS) {
    ESP_LOGE(TAG, "création pet_demo échouée");
    s_scanning.store(false, std::memory_order_release);
    stop_demo_locked();
  }
}

void cb_demo(lv_event_t *) {
  if (s_demo) {
    stop_demo_locked();
  } else {
    start_demo_locked();
  }
}

// Toucher le personnage pendant la démo : animation suivante tout de suite
// (la demande en vol est périmée par la nouvelle, cf. pet_pack::request).
void cb_img(lv_event_t *) {
  if (s_demo) {
    demo_advance_locked();
  }
}

void show_no_pack_locked(Str msg) {
  lv_label_set_text(s_no_pack, i18n::t(msg));
  drop_anim();
  lv_obj_add_flag(s_img, LV_OBJ_FLAG_HIDDEN);
  // Le message centré passerait sous la bulle : la colonne s'efface.
  lv_obj_add_flag(s_col, LV_OBJ_FLAG_HIDDEN);
  lv_obj_remove_flag(s_no_pack, LV_OBJ_FLAG_HIDDEN);
}

void frame_timer_cb(lv_timer_t *) {
  // Écran éteint : rien à montrer, on ne décode pas. version() n'est pas lue,
  // le changement d'humeur éventuel sera vu au rallumage.
  if (!bsp::Bsp::instance().display_on()) {
    return;
  }
  update_clock_locked();

  if (s_demo && s_scan_ready.exchange(false, std::memory_order_acquire)) {
    s_demo_n = s_scan_n;
    for (size_t i = 0; i < s_demo_n; ++i) {
      std::memcpy(s_demo_ids[i], s_scan_buf[i].id, sizeof s_demo_ids[i]);
    }
    if (s_demo_n == 0) {
      stop_demo_locked();
    } else {
      s_deck.reset(s_demo_n, esp_random());
      demo_advance_locked();
    }
  }

  // Pendant la démo l'humeur HA attend : elle revient à l'arrêt.
  const uint32_t v = pet::version();
  if (!s_demo && v != s_version) {
    s_version = v;
    const pet::Snapshot snap = pet::snapshot();
    update_texts_locked(snap);
    request_mood(snap.mood);
  }

  pet_pack::Loaded l{};
  if (pet_pack::take(&l)) {
    drop_anim();
    s_anim = l;
    s_has_anim = true;
    s_frame = 0;
    s_bg_pending = true;
    lv_obj_add_flag(s_no_pack, LV_OBJ_FLAG_HIDDEN);
    lv_obj_remove_flag(s_col, LV_OBJ_FLAG_HIDDEN);
    if (s_demo && s_demo_waiting) {
      // Texte posé avec l'image : la bulle et le personnage changent ensemble.
      s_demo_waiting = false;
      s_demo_fails = 0;
      pet::Snapshot demo{};
      demo.mood = s_anim.fallback ? pet_mood::kContent : s_anim.mood;
      std::snprintf(demo.reason, sizeof demo.reason, "%s", s_anim.meta.name);
      update_texts_locked(demo);
    }
  } else if (s_demo && s_demo_waiting && pet_pack::failure() != pet_pack::Failure::kNone) {
    // Animation absente de ce pack : on passe à la suivante sans message.
    s_demo_waiting = false;
    if (++s_demo_fails >= kDemoMaxFails) {
      stop_demo_locked();
    } else {
      demo_advance_locked();
    }
  } else if (lv_obj_has_flag(s_no_pack, LV_OBJ_FLAG_HIDDEN)) {
    // Carte retirée, dossier absent ou pack illisible : l'animation déjà en
    // mémoire n'est plus celle demandée, on le dit plutôt que de la rejouer.
    const pet_pack::Failure f = pet_pack::failure();
    if (f != pet_pack::Failure::kNone) {
      show_no_pack_locked(f == pet_pack::Failure::kNoPack ? Str::kPetNoPack : Str::kPetNoAnim);
    }
  }

  if (!s_has_anim || !s_buf[0] || !s_buf[1]) {
    return;
  }
  const uint8_t *jpeg = nullptr;
  size_t jpeg_len = 0;
  if (!pet_anim::frame(s_anim.data, s_anim.len, s_frame, &jpeg, &jpeg_len)) {
    s_frame = 0;
    return;
  }
  s_frame = static_cast<uint16_t>((s_frame + 1) % s_anim.info.frame_count);
  // Démo : une boucle complète par animation. La suivante se charge pendant
  // que celle-ci continue, sans écran vide.
  if (s_frame == 0 && s_demo && !s_demo_waiting) {
    demo_advance_locked();
  }
  const bool dec_ok = video_mjpeg::decode_frame(jpeg, jpeg_len, kSize, kSize, s_buf[s_back], s_cap[s_back]);
  // false pendant une session vidéo (moteur JPEG pris) : on saute l'image.
  // Hors session, l'image elle-même est refusée : la rejouer échouerait à
  // chaque tour (jusqu'à 2 s de délai matériel dans la tâche LVGL).
  if (!dec_ok && !camera_session::active()) {
    ESP_LOGW(TAG, "image %u illisible : animation abandonnée", static_cast<unsigned>(s_frame));
    show_no_pack_locked(Str::kPetNoAnim);
    return;
  }
  if (!dec_ok) {
    ESP_LOGD(TAG, "image %u non décodée", static_cast<unsigned>(s_frame));
    return;
  }
  if (s_bg_pending) {
    s_bg_pending = false;
    uint16_t px;
    std::memcpy(&px, s_buf[s_back], sizeof px); // coin haut-gauche = fond
    const uint32_t r = ((px >> 11) & 0x1F) * 255 / 31, g = ((px >> 5) & 0x3F) * 255 / 63, b = (px & 0x1F) * 255 / 31;
    const uint32_t bg = (r << 16) | (g << 8) | b;
    if (bg != s_bg) {
      apply_bg_locked(bg);
    }
  }
  lv_image_set_src(s_img, &s_dsc[s_back]);
  lv_obj_remove_flag(s_img, LV_OBJ_FLAG_HIDDEN);
  s_back ^= 1;
}

void cb_loaded(lv_event_t *) {
  s_shown_min = -1;
  s_shown_yday = -1;
  update_clock_locked();
  lv_obj_add_flag(s_img, LV_OBJ_FLAG_HIDDEN);
  lv_obj_add_flag(s_no_pack, LV_OBJ_FLAG_HIDDEN);
  lv_obj_remove_flag(s_col, LV_OBJ_FLAG_HIDDEN);
  if (!alloc_buffers()) {
    free_buffers_locked();
  }
  s_version = pet::version();
  const pet::Snapshot snap = pet::snapshot();
  update_texts_locked(snap);
  request_mood(snap.mood);
  lv_timer_resume(s_timer);
}

// Tout est rendu en quittant la page, y compris quand une sonnerie ouvre la
// caméra par-dessus : rien ne tourne ni n'occupe la PSRAM hors de la page.
void cb_unloaded(lv_event_t *) {
  lv_timer_pause(s_timer);
  // La démo s'arrête avec la page (retour, sonnerie) ; à la prochaine ouverture
  // la page repart sur l'humeur HA.
  s_demo = false;
  s_demo_waiting = false;
  set_demo_label_locked();
  pet_pack::cancel();
  drop_anim();
  free_buffers_locked();
}

void cb_back(lv_event_t *) { ui::load_home_screen(); }

lv_obj_t *make_back_button(lv_obj_t *parent) {
  const auto &p = ui::theme::active;
  lv_obj_t *btn = lv_button_create(parent);
  lv_obj_set_size(btn, 64, 64);
  lv_obj_set_style_bg_color(btn, lv_color_hex(p.badge), 0);
  lv_obj_set_style_bg_opa(btn, LV_OPA_COVER, 0);
  lv_obj_set_style_border_width(btn, 1, 0);
  lv_obj_set_style_border_color(btn, lv_color_hex(p.hair), 0);
  lv_obj_set_style_shadow_width(btn, 0, 0);
  lv_obj_t *lbl = lv_label_create(btn);
  lv_label_set_text(lbl, LV_SYMBOL_LEFT);
  lv_obj_set_style_text_font(lbl, &montserrat_fr_24, 0);
  lv_obj_set_style_text_color(lbl, lv_color_hex(p.ink), 0);
  lv_obj_center(lbl);
  lv_obj_add_event_cb(btn, cb_back, LV_EVENT_CLICKED, nullptr);
  return btn;
}

} // namespace

void create_screen() {
  s_scr = lv_obj_create(nullptr);
  lv_obj_remove_flag(s_scr, LV_OBJ_FLAG_SCROLLABLE);
  lv_obj_set_style_bg_opa(s_scr, LV_OPA_COVER, 0);

  // Personnage : 640x640 à gauche, centré verticalement (800 - 640 = 2 x 80).
  s_img = lv_image_create(s_scr);
  lv_obj_set_pos(s_img, 64, 80);
  lv_obj_set_size(s_img, kSize, kSize);
  lv_obj_add_flag(s_img, LV_OBJ_FLAG_HIDDEN);
  lv_obj_add_flag(s_img, LV_OBJ_FLAG_CLICKABLE);
  lv_obj_add_event_cb(s_img, cb_img, LV_EVENT_CLICKED, nullptr);

  // Colonne de droite (x 752 -> 1232) en flex : la bulle grandit avec son
  // texte, la raison se place dessous sans calcul de position.
  constexpr int32_t kColX = 64 + kSize + 48;
  constexpr int32_t kColW = 1280 - kColX - 48;
  s_col = lv_obj_create(s_scr);
  lv_obj_t *col = s_col;
  lv_obj_remove_flag(col, LV_OBJ_FLAG_SCROLLABLE);
  lv_obj_set_style_bg_opa(col, LV_OPA_TRANSP, 0);
  lv_obj_set_style_border_width(col, 0, 0);
  lv_obj_set_style_pad_all(col, 0, 0);
  lv_obj_set_style_pad_row(col, 16, 0);
  lv_obj_set_pos(col, kColX, 100);
  // Bas laissé libre pour le bouton Démo (64 px + marges).
  lv_obj_set_size(col, kColW, 800 - 100 - 112);
  lv_obj_set_flex_flow(col, LV_FLEX_FLOW_COLUMN);

  s_clock = lv_label_create(col);
  lv_obj_set_style_text_font(s_clock, &montserrat_fr_64, 0);

  s_date = lv_label_create(col);
  lv_obj_set_width(s_date, LV_PCT(100));
  lv_label_set_long_mode(s_date, LV_LABEL_LONG_WRAP);
  lv_obj_set_style_text_font(s_date, &montserrat_fr_36, 0);
  lv_obj_set_style_margin_bottom(s_date, 48, 0);

  // Bulle : carte blanche, lisible sur n'importe quel fond de pack.
  lv_obj_t *bubble = lv_obj_create(col);
  lv_obj_remove_flag(bubble, LV_OBJ_FLAG_SCROLLABLE);
  lv_obj_set_width(bubble, LV_PCT(100));
  lv_obj_set_height(bubble, LV_SIZE_CONTENT);
  lv_obj_set_style_bg_color(bubble, lv_color_hex(kBubbleBg), 0);
  lv_obj_set_style_bg_opa(bubble, LV_OPA_COVER, 0);
  lv_obj_set_style_radius(bubble, 28, 0);
  lv_obj_set_style_border_width(bubble, 0, 0);
  // Même raison que les tuiles de l'accueil : ombre floutée recalculée à
  // chaque dessin, et la bulle est repeinte à chaque changement d'humeur.
  lv_obj_set_style_shadow_width(bubble, 0, 0);
  lv_obj_set_style_pad_all(bubble, 24, 0);
  s_bubble_lbl = lv_label_create(bubble);
  lv_obj_set_width(s_bubble_lbl, LV_PCT(100));
  lv_label_set_long_mode(s_bubble_lbl, LV_LABEL_LONG_WRAP);
  lv_obj_set_style_text_font(s_bubble_lbl, &montserrat_fr_36, 0);
  lv_obj_set_style_text_color(s_bubble_lbl, lv_color_hex(kBubbleInk), 0);

  s_reason = lv_label_create(col);
  lv_obj_set_width(s_reason, LV_PCT(100));
  lv_label_set_long_mode(s_reason, LV_LABEL_LONG_WRAP);
  lv_obj_set_style_text_font(s_reason, &montserrat_fr_24, 0);
  lv_obj_set_style_text_opa(s_reason, LV_OPA_80, 0);
  lv_obj_set_style_pad_left(s_reason, 24, 0);

  s_no_pack = lv_label_create(s_scr);
  lv_obj_set_width(s_no_pack, 1000);
  lv_label_set_long_mode(s_no_pack, LV_LABEL_LONG_WRAP);
  lv_obj_set_style_text_align(s_no_pack, LV_TEXT_ALIGN_CENTER, 0);
  lv_obj_set_style_text_font(s_no_pack, &montserrat_fr_36, 0);
  lv_label_set_text(s_no_pack, i18n::t(Str::kPetNoPack));
  lv_obj_center(s_no_pack);
  lv_obj_add_flag(s_no_pack, LV_OBJ_FLAG_HIDDEN);

  lv_obj_t *back = make_back_button(s_scr);
  lv_obj_align(back, LV_ALIGN_TOP_RIGHT, -24, 12);

  {
    const auto &p = ui::theme::active;
    lv_obj_t *demo = lv_button_create(s_scr);
    lv_obj_set_size(demo, LV_SIZE_CONTENT, 64);
    lv_obj_set_style_pad_hor(demo, 24, 0);
    lv_obj_set_style_radius(demo, 32, 0);
    lv_obj_set_style_bg_color(demo, lv_color_hex(p.badge), 0);
    lv_obj_set_style_bg_opa(demo, LV_OPA_COVER, 0);
    lv_obj_set_style_border_width(demo, 1, 0);
    lv_obj_set_style_border_color(demo, lv_color_hex(p.hair), 0);
    lv_obj_set_style_shadow_width(demo, 0, 0);
    s_demo_lbl = lv_label_create(demo);
    lv_obj_set_style_text_font(s_demo_lbl, &montserrat_fr_24, 0);
    lv_obj_set_style_text_color(s_demo_lbl, lv_color_hex(p.ink), 0);
    lv_obj_center(s_demo_lbl);
    set_demo_label_locked();
    lv_obj_align(demo, LV_ALIGN_BOTTOM_RIGHT, -24, -24);
    lv_obj_add_event_cb(demo, cb_demo, LV_EVENT_CLICKED, nullptr);
  }

  apply_bg_locked(ui::theme::active.dark_bg);

  // Timer créé en pause : il ne tourne que page affichée (cf. cb_loaded).
  s_timer = lv_timer_create(frame_timer_cb, kFramePeriodMs, nullptr);
  lv_timer_pause(s_timer);
  lv_obj_add_event_cb(s_scr, cb_loaded, LV_EVENT_SCREEN_LOADED, nullptr);
  lv_obj_add_event_cb(s_scr, cb_unloaded, LV_EVENT_SCREEN_UNLOADED, nullptr);
}

void open_screen_from_event() {
  // Sans animation : cf. ui::load_home_screen().
  lv_scr_load(s_scr);
}

bool is_active() { return s_scr != nullptr && lv_screen_active() == s_scr; }

} // namespace ui_pet
