#include "ui_voice.h"

#include <cstdint>
#include <cstdio>

#include "app/camera_session.h"
#include "app/voice_assist.h"
#include "icons.h"
#include "sys/i18n.h"
#include "theme.h"

LV_FONT_DECLARE(montserrat_fr_24);
LV_FONT_DECLARE(montserrat_fr_36);

namespace ui_voice {
namespace {

using i18n::Str;
using voice_logic::Fb;

lv_obj_t *s_box = nullptr;
lv_obj_t *s_label = nullptr;
uint32_t s_seq_shown = 0;

// Timer LVGL : mutex déjà tenu. Ne réécrit que sur nouveau retour.
void poll_cb(lv_timer_t *) {
  if (s_box == nullptr) {
    return;
  }
  // Pendant un flux vidéo l'écran est en direct_mode : LVGL ne dessine plus,
  // et l'assistant est de toute façon coupé.
  if (camera_session::active()) {
    if (!lv_obj_has_flag(s_box, LV_OBJ_FLAG_HIDDEN)) {
      lv_obj_add_flag(s_box, LV_OBJ_FLAG_HIDDEN);
    }
    return;
  }
  char text[192];
  char heard[192];
  uint32_t seq = 0;
  const Fb fb = voice_assist::feedback(text, heard, sizeof text, &seq);
  if (seq == s_seq_shown) {
    return;
  }
  s_seq_shown = seq;
  char line[448]; // les deux textes, icônes et guillemets
  uint32_t edge = ui::theme::active.ok;
  switch (fb) {
  case Fb::kHidden:
    lv_obj_add_flag(s_box, LV_OBJ_FLAG_HIDDEN);
    return;
  case Fb::kListening:
    snprintf(line, sizeof line, "%s %s", ui::icon::kMic,
             i18n::t(Str::kVoiceListening));
    edge = ui::theme::active.mic_on;
    break;
  case Fb::kHeard:
    snprintf(line, sizeof line, "%s \"%s\"", ui::icon::kMic, text);
    edge = ui::theme::active.mic_on;
    break;
  case Fb::kDone: {
    const char *answer = text[0] != '\0' ? text : i18n::t(Str::kVoiceDone);
    if (heard[0] != '\0') {
      snprintf(line, sizeof line, "%s \"%s\"\n%s %s", ui::icon::kMic, heard,
               LV_SYMBOL_OK, answer);
    } else {
      snprintf(line, sizeof line, "%s %s", LV_SYMBOL_OK, answer);
    }
    break;
  }
  case Fb::kError:
    if (text[0] != '\0') {
      snprintf(line, sizeof line, "%s %s : %s", LV_SYMBOL_WARNING,
               i18n::t(Str::kVoiceError), text);
    } else {
      snprintf(line, sizeof line, "%s %s", LV_SYMBOL_WARNING,
               i18n::t(Str::kVoiceError));
    }
    edge = ui::theme::active.ko;
    break;
  }
  lv_label_set_text(s_label, line);
  lv_obj_set_style_border_color(s_box, lv_color_hex(edge), 0);
  lv_obj_remove_flag(s_box, LV_OBJ_FLAG_HIDDEN);
  lv_obj_move_foreground(s_box);
}

} // namespace

void create_overlay() {
  lv_obj_t *layer = lv_layer_top();
  s_box = lv_obj_create(layer);
  lv_obj_remove_flag(s_box, LV_OBJ_FLAG_SCROLLABLE);
  // Le calque supérieur reçoit les touchers : le bandeau ne doit rien
  // intercepter sur la page en dessous.
  lv_obj_remove_flag(s_box, LV_OBJ_FLAG_CLICKABLE);
  lv_obj_set_size(s_box, lv_pct(86), LV_SIZE_CONTENT);
  lv_obj_set_style_bg_color(s_box, lv_color_hex(ui::theme::active.dark_row), 0);
  lv_obj_set_style_bg_opa(s_box, LV_OPA_COVER, 0);
  lv_obj_set_style_radius(s_box, 20, 0);
  lv_obj_set_style_border_width(s_box, 3, 0);
  lv_obj_set_style_pad_all(s_box, 20, 0);
  lv_obj_align(s_box, LV_ALIGN_BOTTOM_MID, 0, -40);

  s_label = lv_label_create(s_box);
  lv_obj_set_width(s_label, lv_pct(100));
  lv_label_set_long_mode(s_label, LV_LABEL_LONG_WRAP);
  lv_obj_set_style_text_align(s_label, LV_TEXT_ALIGN_CENTER, 0);
  // Accents et icône micro : seules les polices _fr les embarquent.
  lv_obj_set_style_text_font(s_label, &montserrat_fr_36, 0);
  lv_obj_set_style_text_color(s_label, lv_color_hex(ui::theme::active.dark_ink),
                              0);
  lv_label_set_text(s_label, "");
  lv_obj_add_flag(s_box, LV_OBJ_FLAG_HIDDEN);

  lv_timer_create(poll_cb, 200, nullptr);
}

lv_obj_t *create_indicator(lv_obj_t *parent) {
  lv_obj_t *lbl = lv_label_create(parent);
  lv_label_set_text(lbl, ui::icon::kMic);
  lv_obj_set_style_text_font(lbl, &montserrat_fr_24, 0);
  lv_obj_set_style_text_color(lbl, lv_color_hex(ui::theme::active.mic_on), 0);
  lv_obj_add_flag(lbl, LV_OBJ_FLAG_HIDDEN);
  return lbl;
}

void sync_indicator(lv_obj_t *indicator, int *shown) {
  if (indicator == nullptr) {
    return;
  }
  const int live = voice_assist::streaming() ? 1 : 0;
  if (live == *shown) {
    return;
  }
  *shown = live;
  if (live) {
    lv_obj_remove_flag(indicator, LV_OBJ_FLAG_HIDDEN);
  } else {
    lv_obj_add_flag(indicator, LV_OBJ_FLAG_HIDDEN);
  }
}

} // namespace ui_voice
