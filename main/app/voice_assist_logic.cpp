#include "voice_assist_logic.h"

#include <cmath>
#include <cstring>

#include "net/esphome_voice_pb.h"

namespace voice_logic {
namespace {

using esphome_voice::Event;

// Fins de run normales côté HA (pas de wake word entendu, détection
// annulée) : esphome les ignore et attend RUN_END.
bool benign(const char *code) {
  return strcmp(code, "wake-word-timeout") == 0 ||
         strcmp(code, "wake_word_detection_aborted") == 0;
}

// HA n'a pas de moteur de wake word configuré : relancer en boucle ne ferait
// qu'inonder son journal. esphome s'arrête jusqu'à une action de
// l'utilisateur ; ici, jusqu'à un réabonnement ou une bascule du réglage.
bool fatal(const char *code) {
  return strcmp(code, "wake-provider-missing") == 0 ||
         strcmp(code, "wake-engine-missing") == 0;
}

} // namespace

namespace {

constexpr int kFloorDbfs = -96;

int to_dbfs(double v) {
  if (v <= 0.0) {
    return kFloorDbfs;
  }
  const double db = 20.0 * std::log10(v / 32768.0);
  return db < kFloorDbfs ? kFloorDbfs : static_cast<int>(std::lround(db));
}

} // namespace

void Level::add(const int16_t *pcm, size_t n) {
  for (size_t i = 0; i < n; i++) {
    const int32_t s = pcm[i];
    const uint32_t a = static_cast<uint32_t>(s < 0 ? -s : s);
    if (a > peak_) {
      peak_ = a;
    }
    sumsq_ += static_cast<uint64_t>(a) * a;
  }
  n_ += static_cast<uint32_t>(n);
}

int Level::peak_dbfs() const { return to_dbfs(peak_); }

int Level::rms_dbfs() const {
  return n_ == 0 ? kFloorDbfs
                 : to_dbfs(std::sqrt(static_cast<double>(sumsq_) / n_));
}

void PcmFifo::push(const int16_t *pcm, size_t n) {
  for (size_t i = 0; i < n; i++) {
    if (len_ == cap_) {
      head_ = (head_ + 1) % cap_;
      len_--;
      dropped_++;
    }
    buf_[(head_ + len_) % cap_] = pcm[i];
    len_++;
  }
}

const int16_t *PcmFifo::peek(size_t *n) const {
  const size_t to_end = cap_ - head_;
  *n = len_ < to_end ? len_ : to_end;
  return buf_ + head_;
}

void PcmFifo::consume(size_t n) {
  if (n > len_) {
    n = len_;
  }
  head_ = len_ == n ? 0 : (head_ + n) % cap_;
  len_ -= n;
}

void PcmFifo::clear() {
  head_ = 0;
  len_ = 0;
  dropped_ = 0;
}

void Machine::set_fb(Fb fb, const char *text) {
  fb_ = fb;
  strncpy(fb_text_, text != nullptr ? text : "", sizeof fb_text_ - 1);
  fb_text_[sizeof fb_text_ - 1] = '\0';
  if (fb == Fb::kHeard) {
    memcpy(heard_, fb_text_, sizeof heard_);
  } else if (fb == Fb::kListening) {
    heard_[0] = '\0'; // nouveau run : la phrase d'avant ne le concerne pas
  }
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
    const bool was_run = run_open();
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
    if (run_open()) {
      to_idle(now_us);
      return Action::kStop;
    }
    if (state_ == State::kListening) {
      to_idle(now_us); // aucun run côté HA : rien à arrêter
    }
    return Action::kNone;
  }
  if (state_ == State::kStarting && now_us >= start_deadline_) {
    to_idle(now_us + backoff(kRetryUs));
    return Action::kStop;
  }
  if (state_ == State::kIdle && now_us - free_since_ >= kFreeHoldUs &&
      now_us >= retry_at_) {
    if (local_) {
      state_ = State::kListening;
      return Action::kNone;
    }
    state_ = State::kStarting;
    start_deadline_ = now_us + kStartTimeoutUs;
    return Action::kStart;
  }
  return Action::kNone;
}

Action Machine::on_wake_word(int64_t now_us) {
  if (!local_ || state_ != State::kListening) {
    return Action::kNone;
  }
  state_ = State::kStarting;
  start_deadline_ = now_us + kStartTimeoutUs;
  set_fb(Fb::kListening, "");
  return Action::kStart;
}

void Machine::on_response(bool ok, int64_t now_us) {
  if (state_ != State::kStarting) {
    return; // run déjà abandonné (sonnerie, désactivation) : réponse périmée
  }
  if (ok) {
    state_ = State::kStreaming;
    if (local_) {
      fails_ = 0; // en local, pas de WAKE_WORD_END : l'acceptation en tient lieu
    }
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
    if (run_open()) {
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
    // Flux audio fermé côté HA avant toute détection : RUN_END suit, et une
    // relance immédiate rebouclait (11 runs en une seconde, 28/11 22:45).
    // Relance différée, sans retour à l'écran : rien d'anormal pour
    // l'utilisateur.
    if (strcmp(ev.code, "no_wake_word") == 0) {
      if (run_open()) {
        to_idle(now_us + backoff(kErrorRetryUs));
      }
      break;
    }
    // Wake word de HA absent : sans objet quand la tablette détecte elle-même.
    if (!local_ && fatal(ev.code)) {
      state_ = State::kHalted;
      break;
    }
    if (run_open()) {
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
