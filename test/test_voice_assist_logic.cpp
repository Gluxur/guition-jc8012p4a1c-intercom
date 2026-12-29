// Run state machine of the voice assistant. Behaviour mirrors esphome's
// voice_assistant.cpp (continuous mode with the wake word in Home
// Assistant): restart after RUN_END, benign wake-word "errors" ignored,
// wake-provider-missing stops retries. Times are explicit microseconds.

#include <gtest/gtest.h>

#include <cstring>

#include "app/voice_assist_logic.h"
#include "net/esphome_voice_pb.h"

namespace {

using esphome_voice::Event;
using esphome_voice::EventMsg;
using voice_logic::Action;
using voice_logic::Fb;
using voice_logic::Machine;
using voice_logic::State;

constexpr int64_t kSec = 1000000;

EventMsg ev(Event type, const char *text = "", const char *code = "",
            const char *message = "") {
  EventMsg e{};
  e.type = static_cast<uint32_t>(type);
  strncpy(e.text, text, sizeof e.text - 1);
  strncpy(e.code, code, sizeof e.code - 1);
  strncpy(e.message, message, sizeof e.message - 1);
  return e;
}

// Free and enabled since t=0, past the hold: a start is requested at 1 s.
Machine started(int64_t *now) {
  Machine m;
  EXPECT_EQ(m.tick(true, true, true, 0), Action::kNone);
  *now = voice_logic::kFreeHoldUs;
  EXPECT_EQ(m.tick(true, true, true, *now), Action::kStart);
  return m;
}

Machine streaming(int64_t *now) {
  Machine m = started(now);
  m.on_response(true, *now);
  EXPECT_EQ(m.state(), State::kStreaming);
  return m;
}

TEST(VoiceLogic, StartsAfterFreeHold) {
  Machine m;
  EXPECT_EQ(m.tick(true, true, true, 0), Action::kNone);
  EXPECT_EQ(m.tick(true, true, true, voice_logic::kFreeHoldUs - 1),
            Action::kNone);
  EXPECT_EQ(m.tick(true, true, true, voice_logic::kFreeHoldUs),
            Action::kStart);
  EXPECT_EQ(m.state(), State::kStarting);
  EXPECT_TRUE(m.wants_wide());
  EXPECT_FALSE(m.wants_audio());
}

TEST(VoiceLogic, BusyResetsTheHold) {
  Machine m;
  m.tick(true, true, true, 0);
  m.tick(true, true, false, kSec / 2); // ring: hold restarts when free again
  EXPECT_EQ(m.tick(true, true, true, kSec), Action::kNone);
  EXPECT_EQ(m.tick(true, true, true, 2 * kSec - 1), Action::kNone);
  EXPECT_EQ(m.tick(true, true, true, 2 * kSec), Action::kStart);
}

TEST(VoiceLogic, NoStartWhenDisabledOrUnsubscribed) {
  Machine m;
  for (int64_t t = 0; t <= 3 * kSec; t += kSec / 4) {
    EXPECT_EQ(m.tick(false, true, true, t), Action::kNone);
  }
  EXPECT_EQ(m.state(), State::kOff);
  Machine n;
  for (int64_t t = 0; t <= 3 * kSec; t += kSec / 4) {
    EXPECT_EQ(n.tick(true, false, true, t), Action::kNone);
  }
  EXPECT_FALSE(n.wants_wide());
}

TEST(VoiceLogic, ResponseOkStreams) {
  int64_t now = 0;
  Machine m = started(&now);
  m.on_response(true, now);
  EXPECT_EQ(m.state(), State::kStreaming);
  EXPECT_TRUE(m.wants_audio());
}

TEST(VoiceLogic, StartErrorBacksOff) {
  int64_t now = 0;
  Machine m = started(&now);
  m.on_response(false, now);
  EXPECT_EQ(m.state(), State::kIdle);
  EXPECT_EQ(m.tick(true, true, true, now + voice_logic::kRetryUs - 1),
            Action::kNone);
  EXPECT_EQ(m.tick(true, true, true, now + voice_logic::kRetryUs),
            Action::kStart);
}

TEST(VoiceLogic, StartTimeoutBacksOff) {
  int64_t now = 0;
  Machine m = started(&now);
  const int64_t t_out = now + voice_logic::kStartTimeoutUs;
  EXPECT_EQ(m.tick(true, true, true, t_out - 1), Action::kNone);
  EXPECT_EQ(m.state(), State::kStarting);
  EXPECT_EQ(m.tick(true, true, true, t_out), Action::kStop);
  EXPECT_EQ(m.state(), State::kIdle);
  EXPECT_EQ(m.tick(true, true, true, t_out + voice_logic::kRetryUs - 1),
            Action::kNone);
  EXPECT_EQ(m.tick(true, true, true, t_out + voice_logic::kRetryUs),
            Action::kStart);
}

TEST(VoiceLogic, RunEndRestarts) {
  int64_t now = 0;
  Machine m = streaming(&now);
  m.on_event(ev(Event::kRunEnd), now + kSec);
  EXPECT_EQ(m.state(), State::kIdle);
  EXPECT_EQ(m.tick(true, true, true, now + kSec), Action::kStart);
}

TEST(VoiceLogic, SttEndStopsAudio) {
  int64_t now = 0;
  Machine m = streaming(&now);
  m.on_event(ev(Event::kSttEnd, "ferme les volets"), now);
  EXPECT_EQ(m.state(), State::kAwaiting);
  EXPECT_FALSE(m.wants_audio());
  EXPECT_TRUE(m.wants_wide());
}

TEST(VoiceLogic, BenignErrorIgnored) {
  int64_t now = 0;
  Machine m = streaming(&now);
  m.on_event(ev(Event::kError, "", "wake-word-timeout"), now);
  m.on_event(ev(Event::kError, "", "wake_word_detection_aborted"), now);
  EXPECT_EQ(m.state(), State::kStreaming);
  EXPECT_EQ(m.feedback(), Fb::kHidden);
}

TEST(VoiceLogic, FatalWakeErrorHalts) {
  int64_t now = 0;
  Machine m = streaming(&now);
  m.on_event(ev(Event::kError, "", "wake-provider-missing"), now);
  EXPECT_EQ(m.state(), State::kHalted);
  for (int64_t t = now; t < now + 60 * kSec; t += kSec) {
    EXPECT_NE(m.tick(true, true, true, t), Action::kStart);
  }
  EXPECT_FALSE(m.wants_wide());
  // Toggling the setting clears it.
  m.tick(false, true, true, now + 61 * kSec);
  m.tick(true, true, true, now + 62 * kSec);
  EXPECT_EQ(m.tick(true, true, true, now + 63 * kSec), Action::kStart);
}

TEST(VoiceLogic, EngineMissingAlsoHalts) {
  int64_t now = 0;
  Machine m = streaming(&now);
  m.on_event(ev(Event::kError, "", "wake-engine-missing"), now);
  EXPECT_EQ(m.state(), State::kHalted);
}

TEST(VoiceLogic, OtherErrorRetriesSooner) {
  int64_t now = 0;
  Machine m = streaming(&now);
  m.on_event(ev(Event::kError, "", "stt-stream-failed", "boom"), now);
  EXPECT_EQ(m.state(), State::kIdle);
  EXPECT_EQ(m.feedback(), Fb::kError);
  EXPECT_STREQ(m.fb_text(), "boom");
  EXPECT_EQ(m.tick(true, true, true, now + voice_logic::kErrorRetryUs - 1),
            Action::kNone);
  EXPECT_EQ(m.tick(true, true, true, now + voice_logic::kErrorRetryUs),
            Action::kStart);
}

TEST(VoiceLogic, UnsubscribeResets) {
  int64_t now = 0;
  Machine m = streaming(&now);
  m.on_event(ev(Event::kError, "", "wake-provider-missing"), now);
  m.on_unsubscribed();
  EXPECT_EQ(m.state(), State::kIdle);
  EXPECT_FALSE(m.wants_wide());
  // Back after a fresh subscription and the hold.
  EXPECT_EQ(m.tick(true, true, true, now + kSec), Action::kNone);
  EXPECT_EQ(m.tick(true, true, true, now + 2 * kSec), Action::kStart);
}

TEST(VoiceLogic, BusyStopsRun) {
  int64_t now = 0;
  Machine m = streaming(&now);
  EXPECT_EQ(m.tick(true, true, false, now + kSec), Action::kStop);
  EXPECT_EQ(m.state(), State::kIdle);
  EXPECT_FALSE(m.wants_wide());
  EXPECT_EQ(m.tick(true, true, false, now + 2 * kSec), Action::kNone);
}

TEST(VoiceLogic, DisableStopsRun) {
  int64_t now = 0;
  Machine m = streaming(&now);
  EXPECT_EQ(m.tick(false, true, true, now + kSec), Action::kStop);
  EXPECT_EQ(m.state(), State::kOff);
}

TEST(VoiceLogic, LateResponseAfterStopIgnored) {
  int64_t now = 0;
  Machine m = started(&now);
  m.tick(true, true, false, now + kSec); // busy: run dropped
  m.on_response(true, now + kSec);
  EXPECT_EQ(m.state(), State::kIdle);
  EXPECT_FALSE(m.wants_audio());
}

TEST(VoiceLogic, FeedbackSequence) {
  int64_t now = 0;
  Machine m = streaming(&now);
  EXPECT_EQ(m.feedback(), Fb::kHidden);
  uint32_t seq = m.fb_seq();
  m.on_event(ev(Event::kWakeWordEnd), now);
  EXPECT_EQ(m.feedback(), Fb::kListening);
  EXPECT_NE(m.fb_seq(), seq);
  seq = m.fb_seq();
  m.on_event(ev(Event::kSttEnd, "je vais me coucher"), now);
  EXPECT_EQ(m.feedback(), Fb::kHeard);
  EXPECT_STREQ(m.fb_text(), "je vais me coucher");
  EXPECT_NE(m.fb_seq(), seq);
  m.on_event(ev(Event::kIntentEnd), now);
  EXPECT_EQ(m.feedback(), Fb::kDone);
  EXPECT_STREQ(m.fb_text(), "");
  m.on_event(ev(Event::kTtsStart, "Bonne nuit"), now);
  EXPECT_EQ(m.feedback(), Fb::kDone);
  EXPECT_STREQ(m.fb_text(), "Bonne nuit");
}

// HA answers 10-50 ms after STT_END: the answer must not wipe out what was
// understood, or nobody ever gets to read it.
TEST(VoiceLogic, HeardTextSurvivesTheAnswer) {
  int64_t now = 0;
  Machine m = streaming(&now);
  EXPECT_STREQ(m.fb_heard(), "");
  m.on_event(ev(Event::kSttEnd, "Maison Dodo."), now);
  m.on_event(ev(Event::kIntentEnd), now);
  EXPECT_STREQ(m.fb_heard(), "Maison Dodo.");
  m.on_event(ev(Event::kTtsStart, "Termine"), now);
  EXPECT_STREQ(m.fb_heard(), "Maison Dodo.");
  EXPECT_STREQ(m.fb_text(), "Termine");
}

// The previous command must not show up next to the answer of a new run.
TEST(VoiceLogic, HeardTextClearedByNextWakeWord) {
  int64_t now = 0;
  Machine m = streaming(&now);
  m.on_event(ev(Event::kSttEnd, "allume"), now);
  m.on_event(ev(Event::kWakeWordEnd), now);
  EXPECT_STREQ(m.fb_heard(), "");

  Machine l;
  l.set_local(true);
  l.tick(true, true, true, 0);
  now = voice_logic::kFreeHoldUs;
  l.tick(true, true, true, now);
  ASSERT_EQ(l.on_wake_word(now), Action::kStart);
  l.on_response(true, now);
  l.on_event(ev(Event::kSttEnd, "allume"), now);
  EXPECT_STREQ(l.fb_heard(), "allume");
  l.on_event(ev(Event::kRunEnd), now);
  now += kSec;
  l.tick(true, true, true, now);
  ASSERT_EQ(l.on_wake_word(now), Action::kStart);
  EXPECT_STREQ(l.fb_heard(), "");
}

TEST(VoiceLogic, FeedbackHides) {
  int64_t now = 0;
  Machine m = streaming(&now);
  m.on_event(ev(Event::kWakeWordEnd), now);
  m.on_event(ev(Event::kSttEnd, "allume"), now);
  m.on_event(ev(Event::kRunEnd), now);
  m.tick(true, true, true, now + voice_logic::kFbHideUs - 1);
  EXPECT_NE(m.feedback(), Fb::kHidden);
  m.tick(true, true, true, now + voice_logic::kFbHideUs);
  EXPECT_EQ(m.feedback(), Fb::kHidden);
}

TEST(VoiceLogic, ListeningWithoutSttHides) {
  // Wake word, then HA ends the run without any STT text (silence).
  int64_t now = 0;
  Machine m = streaming(&now);
  m.on_event(ev(Event::kWakeWordEnd), now);
  m.on_event(ev(Event::kRunEnd), now);
  m.tick(true, true, true, now + voice_logic::kFbHideUs);
  EXPECT_EQ(m.feedback(), Fb::kHidden);
}

// A pipeline that fails every run (broken STT, deleted wake word entity):
// each retry waits twice as long, up to kMaxBackoffUs, instead of a fixed
// 2 s loop that flips the codec and floods both logs forever.
TEST(VoiceLogic, RepeatedErrorsBackOffExponentially) {
  int64_t now = 0;
  Machine m = streaming(&now);
  int64_t expect = voice_logic::kErrorRetryUs;
  for (int i = 0; i < 8; i++) {
    m.on_event(ev(Event::kError, "", "pipeline-not-found", "x"), now);
    EXPECT_EQ(m.tick(true, true, true, now + expect - 1), Action::kNone) << i;
    now += expect;
    ASSERT_EQ(m.tick(true, true, true, now), Action::kStart) << i;
    m.on_response(true, now);
    expect = expect * 2 > voice_logic::kMaxBackoffUs ? voice_logic::kMaxBackoffUs
                                                     : expect * 2;
  }
  EXPECT_EQ(expect, voice_logic::kMaxBackoffUs);
}

TEST(VoiceLogic, StartFailuresBackOffToo) {
  int64_t now = 0;
  Machine m = started(&now);
  m.on_response(false, now);
  now += voice_logic::kRetryUs;
  ASSERT_EQ(m.tick(true, true, true, now), Action::kStart);
  m.on_response(false, now);
  EXPECT_EQ(m.tick(true, true, true, now + 2 * voice_logic::kRetryUs - 1),
            Action::kNone);
  EXPECT_EQ(m.tick(true, true, true, now + 2 * voice_logic::kRetryUs),
            Action::kStart);
}

TEST(VoiceLogic, WakeWordResetsBackoff) {
  int64_t now = 0;
  Machine m = streaming(&now);
  m.on_event(ev(Event::kError, "", "pipeline-not-found"), now);
  now += voice_logic::kErrorRetryUs;
  ASSERT_EQ(m.tick(true, true, true, now), Action::kStart);
  m.on_response(true, now);
  // A run that hears the wake word proves the pipeline works.
  m.on_event(ev(Event::kWakeWordEnd), now);
  m.on_event(ev(Event::kRunEnd), now);
  ASSERT_EQ(m.tick(true, true, true, now), Action::kStart);
  m.on_response(true, now);
  m.on_event(ev(Event::kError, "", "pipeline-not-found"), now);
  EXPECT_EQ(m.tick(true, true, true, now + voice_logic::kErrorRetryUs),
            Action::kStart);
}

// --- Wake word détecté sur la tablette (mode local) --------------------------

// Libre et abonné depuis t=0, après le délai : écoute locale à 1 s.
Machine listening(int64_t *now) {
  Machine m;
  m.set_local(true);
  EXPECT_EQ(m.tick(true, true, true, 0), Action::kNone);
  *now = voice_logic::kFreeHoldUs;
  EXPECT_EQ(m.tick(true, true, true, *now), Action::kNone);
  EXPECT_EQ(m.state(), State::kListening);
  return m;
}

TEST(VoiceLogicLocal, ListensWithoutAskingHa) {
  int64_t now;
  Machine m = listening(&now);
  EXPECT_TRUE(m.wants_wide());       // codec à 16 kHz pour le modèle
  EXPECT_TRUE(m.wants_detection());
  EXPECT_FALSE(m.wants_audio());     // rien ne part vers HA
  EXPECT_FALSE(m.run_open());
  EXPECT_EQ(m.tick(true, true, true, now + 10 * kSec), Action::kNone);
}

TEST(VoiceLogicLocal, NotBeforeFreeHold) {
  Machine m;
  m.set_local(true);
  m.tick(true, true, true, 0);
  m.tick(true, true, true, voice_logic::kFreeHoldUs - 1);
  EXPECT_EQ(m.state(), State::kIdle);
  EXPECT_FALSE(m.wants_detection());
}

TEST(VoiceLogicLocal, WakeWordStartsRun) {
  int64_t now;
  Machine m = listening(&now);
  EXPECT_EQ(m.on_wake_word(now), Action::kStart);
  EXPECT_EQ(m.state(), State::kStarting);
  EXPECT_FALSE(m.wants_detection());
  EXPECT_TRUE(m.run_open());
  EXPECT_EQ(m.feedback(), Fb::kListening);
  m.on_response(true, now);
  EXPECT_EQ(m.state(), State::kStreaming);
  EXPECT_TRUE(m.wants_audio());
}

TEST(VoiceLogicLocal, WakeWordIgnoredOutsideListening) {
  Machine m;
  m.set_local(true);
  EXPECT_EQ(m.on_wake_word(0), Action::kNone);
  int64_t now;
  Machine s = listening(&now);
  s.on_wake_word(now);
  EXPECT_EQ(s.on_wake_word(now), Action::kNone); // déjà en démarrage
  EXPECT_EQ(s.state(), State::kStarting);
}

TEST(VoiceLogicLocal, BackToListeningAfterRunEnd) {
  int64_t now;
  Machine m = listening(&now);
  m.on_wake_word(now);
  m.on_response(true, now);
  m.on_event(ev(Event::kSttEnd, "allume la lumière"), now);
  m.on_event(ev(Event::kRunEnd), now);
  EXPECT_FALSE(m.run_open());
  EXPECT_EQ(m.tick(true, true, true, now), Action::kNone);
  EXPECT_EQ(m.state(), State::kListening);
}

TEST(VoiceLogicLocal, RingtoneWhileListeningSendsNoStop) {
  // Aucun run n'existe côté HA : une requête d'arrêt serait parasite.
  int64_t now;
  Machine m = listening(&now);
  EXPECT_EQ(m.tick(true, true, false, now + 1), Action::kNone);
  EXPECT_EQ(m.state(), State::kIdle);
  EXPECT_FALSE(m.wants_wide());
}

TEST(VoiceLogicLocal, DisableWhileListeningSendsNoStop) {
  int64_t now;
  Machine m = listening(&now);
  EXPECT_EQ(m.tick(false, true, true, now + 1), Action::kNone);
  EXPECT_EQ(m.state(), State::kOff);
}

TEST(VoiceLogicLocal, RingtoneDuringRunStops) {
  int64_t now;
  Machine m = listening(&now);
  m.on_wake_word(now);
  m.on_response(true, now);
  EXPECT_EQ(m.tick(true, true, false, now + 1), Action::kStop);
  EXPECT_EQ(m.state(), State::kIdle);
}

TEST(VoiceLogicLocal, RefusedRunWaitsBeforeListening) {
  int64_t now;
  Machine m = listening(&now);
  m.on_wake_word(now);
  m.on_response(false, now);
  EXPECT_EQ(m.state(), State::kIdle);
  m.tick(true, true, true, now + 1);
  EXPECT_EQ(m.state(), State::kIdle);
  m.tick(true, true, true, now + 2 * voice_logic::kRetryUs + 1);
  EXPECT_EQ(m.state(), State::kListening);
}

TEST(VoiceLogicLocal, StartTimeoutReturnsToIdle) {
  int64_t now;
  Machine m = listening(&now);
  m.on_wake_word(now);
  EXPECT_EQ(m.tick(true, true, true, now + voice_logic::kStartTimeoutUs),
            Action::kStop);
  EXPECT_EQ(m.state(), State::kIdle);
}

TEST(VoiceLogicLocal, NoWakeWordStateIsIgnored) {
  // « wake-provider-missing » ne concerne que le wake word de HA : en local
  // la tablette n'en a pas besoin, pas d'arrêt définitif.
  int64_t now;
  Machine m = listening(&now);
  m.on_wake_word(now);
  m.on_response(true, now);
  m.on_event(ev(Event::kError, "", "wake-provider-missing", "x"), now);
  EXPECT_NE(m.state(), State::kHalted);
}

// --- File de l'audio entre le wake word et l'acceptation de HA ---------------

TEST(PcmFifo, KeepsOrder) {
  int16_t store[8];
  voice_logic::PcmFifo f(store, 8);
  const int16_t a[3] = {1, 2, 3};
  f.push(a, 3);
  EXPECT_EQ(f.size(), 3u);
  size_t n = 0;
  const int16_t *p = f.peek(&n);
  ASSERT_EQ(n, 3u);
  EXPECT_EQ(p[0], 1);
  EXPECT_EQ(p[2], 3);
  f.consume(2);
  p = f.peek(&n);
  ASSERT_EQ(n, 1u);
  EXPECT_EQ(p[0], 3);
}

TEST(PcmFifo, OverflowDropsOldest) {
  // HA lent à répondre : on perd le début, jamais la fin de la commande, et
  // la tâche micro n'attend jamais.
  int16_t store[4];
  voice_logic::PcmFifo f(store, 4);
  const int16_t a[6] = {1, 2, 3, 4, 5, 6};
  f.push(a, 6);
  EXPECT_EQ(f.size(), 4u);
  EXPECT_EQ(f.dropped(), 2u);
  int16_t out[4];
  size_t got = 0;
  while (f.size() > 0) {
    size_t n = 0;
    const int16_t *p = f.peek(&n);
    for (size_t k = 0; k < n; k++) {
      out[got++] = p[k];
    }
    f.consume(n);
  }
  ASSERT_EQ(got, 4u);
  EXPECT_EQ(out[0], 3);
  EXPECT_EQ(out[3], 6);
}

TEST(PcmFifo, PeekIsContiguousAcrossWrap) {
  int16_t store[4];
  voice_logic::PcmFifo f(store, 4);
  const int16_t a[3] = {1, 2, 3};
  f.push(a, 3);
  f.consume(2); // reste 3, en case 2
  const int16_t b[2] = {4, 5};
  f.push(b, 2); // 4 en case 3, 5 repart en case 0
  size_t n = 0;
  const int16_t *p = f.peek(&n);
  ASSERT_EQ(n, 2u);
  EXPECT_EQ(p[0], 3);
  EXPECT_EQ(p[1], 4);
  f.consume(2);
  p = f.peek(&n);
  ASSERT_EQ(n, 1u);
  EXPECT_EQ(p[0], 5);
}

TEST(PcmFifo, ClearEmpties) {
  int16_t store[4];
  voice_logic::PcmFifo f(store, 4);
  const int16_t a[2] = {1, 2};
  f.push(a, 2);
  f.clear();
  EXPECT_EQ(f.size(), 0u);
  EXPECT_EQ(f.dropped(), 0u);
  size_t n = 7;
  f.peek(&n);
  EXPECT_EQ(n, 0u);
}

} // namespace

// Niveau du micro (bilan 30 s). dBFS = 20 log10(x / 32768), arrondi à l'entier.
// Valeurs attendues calculées à la main :
//   crête 3277 -> 20 log10(0.1000) = -20.0
//   RMS d'un signal constant 1000 -> 20 log10(1000/32768) = -30.3 -> -30
//   pleine échelle -32768 -> 0 ; silence -> plancher -96.
TEST(VoiceLevel, SilenceIsFloor) {
  voice_logic::Level l;
  const int16_t z[4] = {0, 0, 0, 0};
  l.add(z, 4);
  EXPECT_EQ(l.peak_dbfs(), -96);
  EXPECT_EQ(l.rms_dbfs(), -96);
}

TEST(VoiceLevel, EmptyIsFloor) {
  const voice_logic::Level l;
  EXPECT_EQ(l.peak_dbfs(), -96);
  EXPECT_EQ(l.rms_dbfs(), -96);
}

TEST(VoiceLevel, PeakAndRms) {
  voice_logic::Level l;
  const int16_t a[4] = {1000, -1000, 1000, -1000};
  l.add(a, 4);
  EXPECT_EQ(l.rms_dbfs(), -30);
  const int16_t b[1] = {-3277};
  voice_logic::Level p;
  p.add(b, 1);
  EXPECT_EQ(p.peak_dbfs(), -20);
}

TEST(VoiceLevel, FullScaleNegativeIsZero) {
  voice_logic::Level l;
  const int16_t m[1] = {-32768};
  l.add(m, 1);
  EXPECT_EQ(l.peak_dbfs(), 0);
  EXPECT_EQ(l.rms_dbfs(), 0);
}

TEST(VoiceLevel, AccumulatesAcrossChunks) {
  voice_logic::Level l;
  const int16_t loud[1] = {3277};
  const int16_t quiet[1] = {10};
  l.add(quiet, 1);
  l.add(loud, 1);
  EXPECT_EQ(l.peak_dbfs(), -20);
}

// HA ends a run with no_wake_word when its audio stream closed before any
// detection (measured 28/11 22:45: the run ended 30 ms after it started, the
// board restarted at once, eleven times in one second). Retry after a delay,
// silently: nothing went wrong from the user's point of view.
TEST(VoiceLogic, NoWakeWordRetriesAfterDelayWithoutFeedback) {
  int64_t now = 0;
  Machine m = streaming(&now);
  m.on_event(ev(Event::kError, "", "no_wake_word"), now);
  m.on_event(ev(Event::kRunEnd), now);
  EXPECT_EQ(m.state(), State::kIdle);
  EXPECT_EQ(m.feedback(), Fb::kHidden);
  EXPECT_FALSE(m.wants_wide());
  EXPECT_EQ(m.tick(true, true, true, now + 1), Action::kNone);
  EXPECT_EQ(m.tick(true, true, true, now + voice_logic::kErrorRetryUs - 1),
            Action::kNone);
  EXPECT_EQ(m.tick(true, true, true, now + voice_logic::kErrorRetryUs),
            Action::kStart);
}
