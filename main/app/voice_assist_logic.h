#pragma once

// Décision pure de l'assistant vocal (satellite Assist de Home Assistant,
// wake word détecté côté HA) : quand démarrer/arrêter un « run » du pipeline,
// quand envoyer l'audio, quoi afficher. Calquée sur le mode continu
// d'esphome (voice_assistant.cpp) : un run par wake word, relancé dès
// RUN_END. Sans ESP-IDF : testée sur host (test/test_voice_assist_logic.cpp).

#include <cstddef>
#include <cstdint>

namespace esphome_voice {
struct EventMsg;
}

namespace voice_logic {

enum class State : uint8_t {
  kOff,       // désactivé par l'utilisateur
  kIdle,      // en attente : voie libre, abonnement HA, délai de reprise
  kListening, // mode local : le modèle de la tablette écoute, rien ne part
  kStarting,  // VoiceAssistantRequest envoyée, réponse attendue
  kStreaming, // micro envoyé à HA (wake word puis STT)
  kAwaiting,  // STT terminé, attente de RUN_END (plus d'audio)
  kHalted,    // HA n'a pas de moteur de wake word : pas de relance en boucle
};

enum class Action : uint8_t { kNone, kStart, kStop };

// Retour à l'écran.
enum class Fb : uint8_t { kHidden, kListening, kHeard, kDone, kError };

// Voie libre (pas de sonnerie ni d'appel) depuis au moins ce délai avant de
// reprendre le codec : évite de rebasculer 8/16 kHz entre deux sonneries.
inline constexpr int64_t kFreeHoldUs = 1000000;
inline constexpr int64_t kStartTimeoutUs = 5000000;
inline constexpr int64_t kRetryUs = 5000000;
inline constexpr int64_t kErrorRetryUs = 2000000;
inline constexpr int64_t kFbHideUs = 4000000;
// Plafond du délai de reprise après échecs consécutifs (doublé à chaque échec).
inline constexpr int64_t kMaxBackoffUs = 60000000;

// Niveau du micro sur une fenêtre (bilan 30 s du log) : distingue un wake
// word sourd faute de son (micro muet, gain nul, codec mal reconfiguré à
// 16 kHz) d'un modèle qui ne reconnaît pas la voix.
class Level {
public:
  void add(const int16_t *pcm, size_t n);
  // dBFS arrondis, plancher -96 (silence ou fenêtre vide).
  [[nodiscard]] int peak_dbfs() const;
  [[nodiscard]] int rms_dbfs() const;

private:
  uint32_t peak_ = 0;
  uint64_t sumsq_ = 0;
  uint32_t n_ = 0;
};

// File d'échantillons sur une mémoire fournie par l'appelant : l'audio qui
// suit le wake word local attend l'acceptation de HA, puis part au rythme où
// l'API le prend. Pleine, elle écrase le plus ancien : la tâche micro ne
// bloque jamais. Sans verrou (une seule tâche).
class PcmFifo {
public:
  PcmFifo(int16_t *store, size_t cap) : buf_(store), cap_(cap) {}
  void push(const int16_t *pcm, size_t n);
  // Plus ancien bloc contigu (*n échantillons, 0 si vide).
  const int16_t *peek(size_t *n) const;
  void consume(size_t n);
  void clear();
  [[nodiscard]] size_t size() const { return len_; }
  // Échantillons écrasés depuis le dernier clear().
  [[nodiscard]] size_t dropped() const { return dropped_; }

private:
  int16_t *buf_;
  size_t cap_;
  size_t head_ = 0; // plus ancien
  size_t len_ = 0;
  size_t dropped_ = 0;
};

class Machine {
public:
  // Appelée périodiquement par la tâche micro. `audio_free` : rien d'autre
  // n'utilise le codec (sonnerie, appel, caméra, OTA).
  Action tick(bool enabled, bool subscribed, bool audio_free, int64_t now_us);
  // Mode local : le wake word est détecté sur la tablette (app/wake_word).
  // Sans modèle chargé, mode HA : micro en continu, wake word chez HA.
  void set_local(bool local) { local_ = local; }
  // Le modèle local a entendu le mot : kStart depuis kListening, sinon rien.
  Action on_wake_word(int64_t now_us);
  // VoiceAssistantResponse : ok = pas d'erreur et audio par l'API (port 0).
  void on_response(bool ok, int64_t now_us);
  void on_event(const esphome_voice::EventMsg &ev, int64_t now_us);
  // Client HA parti ou désabonné : le run en cours n'existe plus côté HA.
  void on_unsubscribed();

  [[nodiscard]] State state() const { return state_; }
  [[nodiscard]] bool wants_audio() const { return state_ == State::kStreaming; }
  // Un run existe côté HA (demandé ou ouvert) : le quitter exige un stop.
  [[nodiscard]] bool run_open() const {
    return state_ == State::kStarting || state_ == State::kStreaming ||
           state_ == State::kAwaiting;
  }
  // Codec à 16 kHz voulu : run ouvert, ou écoute locale.
  [[nodiscard]] bool wants_wide() const {
    return run_open() || state_ == State::kListening;
  }
  // Le micro doit passer par le modèle local.
  [[nodiscard]] bool wants_detection() const {
    return state_ == State::kListening;
  }
  [[nodiscard]] Fb feedback() const { return fb_; }
  [[nodiscard]] const char *fb_text() const { return fb_text_; }
  // Phrase comprise par HA pour ce run (vide avant STT_END). Gardée à côté de
  // la réponse : celle-ci arrive 10 à 50 ms après et l'effaçait de l'écran.
  [[nodiscard]] const char *fb_heard() const { return heard_; }
  [[nodiscard]] uint32_t fb_seq() const { return fb_seq_; }

private:
  void set_fb(Fb fb, const char *text);
  void to_idle(int64_t retry_at);
  // Délai avant la prochaine tentative après un échec : `base`, doublé à
  // chaque échec consécutif, plafonné à kMaxBackoffUs.
  int64_t backoff(int64_t base);

  State state_ = State::kOff;
  bool free_ = false;
  int64_t free_since_ = 0;
  int64_t retry_at_ = 0;
  int64_t start_deadline_ = 0;
  Fb fb_ = Fb::kHidden;
  char fb_text_[192] = {};
  char heard_[192] = {};
  uint32_t fb_seq_ = 0;
  bool fb_hide_armed_ = false;
  int64_t fb_hide_at_ = 0;
  uint8_t fails_ = 0; // échecs consécutifs ; remis à 0 par un wake word entendu
  bool local_ = false;
};

} // namespace voice_logic
