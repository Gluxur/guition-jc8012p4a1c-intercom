#include "voice_assist_logic.h"

#include <cstring>

#include "net/esphome_voice_pb.h"

namespace voice_logic {
namespace {

using esphome_voice::Event;

// Fins de run normales côté HA (pas de wake word entendu, détection
// annulée) : esphome les ignore et attend RUN_END.
bool benign(const char *code) {
  return strcmp(code, "wake-word-timeout") == 0 ||
         strcmp(code, "wake_word_detection_aborted") == 0 ||
         strcmp(code, "no_wake_word") == 0;
}

// HA n'a pas de moteur de wake word configuré : relancer en boucle ne ferait
// qu'inonder son journal. esphome s'arrête jusqu'à une action de
// l'utilisateur ; ici, jusqu'à un réabonnement ou une bascule du réglage.
bool fatal(const char *code) {
  return strcmp(code, "wake-provider-missing") == 0 ||
         strcmp(code, "wake-engine-missing") == 0;
}

} // namespace

void Machine::set_fb(Fb fb, const char *text) {
  fb_ = fb;
  strncpy(fb_text_, text != nullptr ? text : "", sizeof fb_text_ - 1);
  fb_text_[sizeof fb_text_ - 1] = '\0';
  fb_seq_++;
  fb_hide_armed_ = false;
}

void Machine::to_idle(int64_t retry_at) {
  state_ = State::kIdle;
  retry_at_ = retry_at;
}

int64_t Machine::backoff(int64_t base) {
  int64_t d = base;
  for (uint8_t i = 0; i < fails_ && d < kMaxBackoffUs; i++) {
    d *= 2;
  }
  if (fails_ < 255) {
    fails_++;
  }
  return d < kMaxBackoffUs ? d : kMaxBackoffUs;
}

Action Machine::tick(bool enabled, bool subscribed, bool audio_free,
                     int64_t now_us) {
  if (fb_hide_armed_ && now_us >= fb_hide_at_) {
    set_fb(Fb::kHidden, "");
  }
  if (!enabled) {
    const bool was_run = wants_wide();
    state_ = State::kOff;
    free_ = false;
    fails_ = 0;
    return was_run ? Action::kStop : Action::kNone;
  }
  if (audio_free && !free_) {
    free_since_ = now_us;
  }
  free_ = audio_free;
  if (state_ == State::kOff) {
    to_idle(0);
  }
  if (state_ == State::kHalted) {
    return Action::kNone;
  }
  if (!subscribed || !audio_free) {
    if (wants_wide()) {
      to_idle(now_us);
      return Action::kStop;
    }
    return Action::kNone;
  }
  if (state_ == State::kStarting && now_us >= start_deadline_) {
    to_idle(now_us + backoff(kRetryUs));
    return Action::kStop;
  }
  if (state_ == State::kIdle && now_us - free_since_ >= kFreeHoldUs &&
      now_us >= retry_at_) {
    state_ = State::kStarting;
    start_deadline_ = now_us + kStartTimeoutUs;
    return Action::kStart;
  }
  return Action::kNone;
}

void Machine::on_response(bool ok, int64_t now_us) {
  if (state_ != State::kStarting) {
    return; // run déjà abandonné (sonnerie, désactivation) : réponse périmée
  }
  if (ok) {
    state_ = State::kStreaming;
  } else {
    to_idle(now_us + backoff(kRetryUs));
  }
}

void Machine::on_event(const esphome_voice::EventMsg &ev, int64_t now_us) {
  switch (static_cast<Event>(ev.type)) {
  case Event::kWakeWordEnd:
    fails_ = 0; // le pipeline fonctionne de bout en bout jusqu'ici
    set_fb(Fb::kListening, "");
    break;
  case Event::kSttEnd:
    if (state_ == State::kStreaming) {
      state_ = State::kAwaiting;
    }
    set_fb(Fb::kHeard, ev.text);
    break;
  case Event::kIntentEnd:
    set_fb(Fb::kDone, "");
    break;
  case Event::kTtsStart:
    if (ev.text[0] != '\0') {
      set_fb(Fb::kDone, ev.text);
    }
    break;
  case Event::kRunEnd:
    if (wants_wide()) {
      to_idle(now_us);
    }
    if (fb_ != Fb::kHidden) {
      fb_hide_armed_ = true;
      fb_hide_at_ = now_us + kFbHideUs;
    }
    break;
  case Event::kError:
    if (benign(ev.code)) {
      break;
    }
    if (fatal(ev.code)) {
      state_ = State::kHalted;
      break;
    }
    if (wants_wide()) {
      to_idle(now_us + backoff(kErrorRetryUs));
    }
    set_fb(Fb::kError, ev.message);
    fb_hide_armed_ = true;
    fb_hide_at_ = now_us + kFbHideUs;
    break;
  default:
    break;
  }
}

void Machine::on_unsubscribed() {
  if (state_ != State::kOff) {
    to_idle(0);
  }
  // Nouvelle connexion = nouveau délai de voie libre.
  free_ = false;
  fails_ = 0;
}

} // namespace voice_logic
