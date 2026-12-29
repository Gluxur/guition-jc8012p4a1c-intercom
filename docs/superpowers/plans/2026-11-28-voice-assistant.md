# Voice assistant (Assist satellite) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The tablet streams 16 kHz microphone audio to Home Assistant over the ESPHome native API so HA's openWakeWord ("Hé Maison") + Assist pipeline can run voice commands; results shown on screen.

**Architecture:** `Bsp` gains a guarded 8/16 kHz codec switch; `aud_render` and `mic_session` force 8 kHz before using the codec, the voice task asks for 16 kHz with a veto. `net/esphome_api` learns the six Voice Assistant messages (codec in pure `net/esphome_voice_pb`). `app/voice_assist` owns the mic task and a pure state machine (`app/voice_assist_logic`), and feeds a UI overlay + status-bar mic icon.

**Tech Stack:** ESP-IDF 6.0.1, FreeRTOS, esp_codec_dev (ES8311), LVGL 9, GoogleTest (host).

**Spec:** `docs/superpowers/specs/2026-11-28-voice-assistant-design.md`

## Global Constraints

- Protocol ids/fields exactly as the spec's table (89, 90, 91, 92, 106; DeviceInfo field 17 = `1 | 4`). API version stays 1.13.
- Audio to HA: 16 kHz s16le mono, 512-sample (1024-byte) chunks.
- Call path stays 8 kHz; codec boot default 8 kHz.
- Ring delay budget < 50 ms; the switch logs its duration once per switch (`ESP_LOGI`, not a hot path).
- No `ESP_ERROR_CHECK`, no `ESP_LOGI` per audio chunk, `LvglLock` in explicit blocks, every UI text in `fr.h` + `en.h`.
- Pref default **off**; HA switch `object_id = "voice_assistant"` (category config).
- Assistant paused while: disabled, HA not subscribed, ringtone/flush/streaming in `aud_render`, `camera_session::active()`, `mic_session::active()`, `ota_ctrl::in_progress()`; must be free for 1 s before 16 kHz is taken again.

## Review Focus

1. Ring arrives while the voice task is mid-read at 16 kHz → ringtone must play at 8 kHz (aud_render switches before its first frame; veto re-checked under the Bsp audio mutex).
2. HA has no wake word engine (`wake-provider-missing`) → no restart loop: machine halts until resubscription or pref toggle (logic test `FatalWakeErrorHalts`).
3. HA disconnects mid-run → stop streaming, no stale run, restart after resubscribe (logic test `UnsubscribeResets`).
4. HA answers `VoiceAssistantResponse{error}` or never answers → retry with backoff, not a tight loop (logic tests `StartErrorBacksOff`, `StartTimeoutBacksOff`).
5. Malformed / truncated event messages or very long STT text → decoded safely, text truncated (pb test `EventTextTruncated`).

---

### Task 1: Codec sample-rate switch in Bsp

**Files:** Modify `components/bsp/include/bsp.h`, `components/bsp/bsp.cpp`.

**Interfaces — Produces:**
- `esp_err_t Bsp::set_sample_rate(uint32_t hz, bool (*veto)() = nullptr);` — 8000 or 16000. Under an internal FreeRTOS mutex: if `veto && veto()` returns `ESP_ERR_INVALID_STATE` without touching anything; no-op if already at `hz`. Mutes DAC, disables TX+RX, `i2s_channel_reconfig_std_clock` on both, ES8311 `set_fs` via the stored `audio_codec_if_t*`, re-enables, unmutes. Refused (`ESP_ERR_INVALID_STATE`) while `mic_ref_` is on. Logs `"codec %lu Hz en %lld us"`.
- `[[nodiscard]] uint32_t Bsp::sample_rate() const;` (atomic).

- [ ] Implement; keep `kAudioSampleRate` as the boot value.
- [ ] `idf.py build` compiles.
- [ ] Commit `feat(bsp): guarded 8/16 kHz codec switch`.

### Task 2: Callers force 8 kHz; aud_render exposes idle

**Files:** Modify `main/app/audio_pipeline.{h,cpp}`, `main/app/mic_session.cpp`.

**Interfaces — Produces:** `[[nodiscard]] bool audio_pipeline::idle();` — true when render task is not ringing, not streaming, no flush frames pending (atomic written by the task).
- [ ] Before each `play_pcm` in `render_task` (ring frame, prime, flush, remote slot): `Bsp::set_sample_rate(8000)`.
- [ ] `mic_session` send task: `set_sample_rate(8000)` before its first read.
- [ ] Build; commit `feat(audio): codec back to 8 kHz before any call/ring audio`.

### Task 3: Voice protobuf codec (pure)

**Files:** Create `main/net/esphome_voice_pb.{h,cpp}`, `test/test_esphome_voice_pb.cpp`; modify `main/CMakeLists.txt`, `test/CMakeLists.txt`.

**Interfaces — Produces (namespace `esphome_voice`):**
- `constexpr uint32_t kFeatureVoiceAssistant = 1, kFeatureApiAudio = 4; kSubscribeApiAudio = 1; kRequestUseVad = 1, kRequestUseWakeWord = 2;`
- `enum class Event : uint32_t { kError=0, kRunStart=1, kRunEnd=2, kSttStart=3, kSttEnd=4, kIntentStart=5, kIntentEnd=6, kTtsStart=7, kTtsEnd=8, kWakeWordStart=9, kWakeWordEnd=10, kSttVadStart=11, kSttVadEnd=12 };`
- `struct Subscribe { bool subscribe; uint32_t flags; }; bool decode_subscribe(const uint8_t*, size_t, Subscribe*);`
- `struct Response { uint32_t port; bool error; }; bool decode_response(const uint8_t*, size_t, Response*);`
- `struct EventMsg { uint32_t type; char text[192]; char code[48]; char message[96]; }; bool decode_event(const uint8_t*, size_t, EventMsg*);` — copies data `text`, `code`, `message` (NUL-terminated, truncated).
- `void encode_request(esphome_pb::Writer&, bool start, uint32_t flags);`
- `void encode_audio(esphome_pb::Writer&, const void *pcm, size_t bytes, bool end);`

- [ ] Tests (hand-written bytes from field numbers): `RequestStartWakeWord` → `{0x08,0x01,0x18,0x02}`; `RequestStop` → `{}`; `AudioChunk` 4 bytes → `{0x0a,0x04,b0..b3}`; `AudioEnd` → `{0x10,0x01}`; `SubscribeApiAudio` `{0x08,0x01,0x10,0x01}`; `ResponsePortZero` `{}` → port 0, !error; `ResponseError` `{0x10,0x01}`; `EventSttEnd` `{0x08,0x04,0x12,0x0c,0x0a,0x04,'t','e','x','t',0x12,0x04,'a','l','l','o'}` → type 4, text "allo"; `EventErrorCode`; `EventTextTruncated` (300-char text → 191 chars); `EventMalformed` returns false.
- [ ] Run, see fail; implement; pass; mutate (swap a field number) → fail; restore.
- [ ] Commit `feat(api): voice assistant protobuf codec`.

### Task 4: esphome_api voice transport

**Files:** Modify `main/net/esphome_api.{h,cpp}`.

**Interfaces — Produces:**
```cpp
struct VoiceHooks {   // all called in the server task
  void (*on_subscribe)(bool subscribed);       // subscribe with API_AUDIO, or unsubscribe / client gone
  void (*on_response)(bool ok);                // ok = !error && port == 0
  void (*on_event)(const esphome_voice::EventMsg &ev);
};
// Config gains: const VoiceHooks *voice = nullptr;  non-null => DeviceInfo field 17 = 1|4
bool voice_start();          // queue VoiceAssistantRequest{start, USE_WAKE_WORD}; any task
void voice_stop();           // queue Request{start=false} + Audio{end}; clears audio ring
size_t voice_audio(const int16_t *pcm, size_t samples); // copy into 8 KB PSRAM ring, returns samples accepted
[[nodiscard]] bool voice_subscribed();
```
- [ ] Voice subscriber = one client (`c.sub_voice`), cleared in `close_client` (fires `on_subscribe(false)`).
- [ ] Server loop: send pending start/stop, drain ring in ≤1024-byte `VoiceAssistantAudio`; `select` timeout 20 ms while the ring is non-empty or a run is active, else 100 ms.
- [ ] Build; commit `feat(api): voice assistant messages and audio streaming`.

### Task 5: Voice state machine (pure)

**Files:** Create `main/app/voice_assist_logic.{h,cpp}`, `test/test_voice_assist_logic.cpp`; CMake both.

**Interfaces — Produces (namespace `voice_logic`):**
```cpp
enum class State : uint8_t { kOff, kIdle, kStarting, kStreaming, kAwaiting, kHalted };
enum class Action : uint8_t { kNone, kStart, kStop };
enum class Fb : uint8_t { kHidden, kListening, kHeard, kDone, kError };
class Machine {
 public:
  Action tick(bool enabled, bool subscribed, bool audio_free, int64_t now_us);
  void on_response(bool ok, int64_t now_us);
  void on_event(const esphome_voice::EventMsg &ev, int64_t now_us);
  void on_unsubscribed();
  [[nodiscard]] State state() const;
  [[nodiscard]] bool wants_audio() const;    // kStreaming
  [[nodiscard]] bool wants_wide() const;     // kStarting/kStreaming/kAwaiting
  [[nodiscard]] Fb feedback() const; [[nodiscard]] const char *fb_text() const;
  [[nodiscard]] uint32_t fb_seq() const;     // bumps on each feedback change
};
constexpr int64_t kFreeHoldUs = 1'000'000, kStartTimeoutUs = 5'000'000,
                  kRetryUs = 5'000'000, kErrorRetryUs = 2'000'000, kFbHideUs = 4'000'000;
```
Rules: start only when enabled && subscribed && audio_free continuously ≥ kFreeHoldUs && now ≥ retry_at; response ok → Streaming; error/timeout → Idle, retry +kRetryUs; STT_END → Awaiting (stop audio); RUN_END → Idle, immediate restart; ERROR benign codes ignored; `wake-provider-missing`/`wake-engine-missing` → Halted (cleared by unsubscribe or enabled=false); other ERROR → Idle, retry +kErrorRetryUs; losing enabled/subscribed/free in a run → Action::kStop, Idle. Feedback: WAKE_WORD_END→Listening, STT_END→Heard(text), TTS_START with text→Done(text), INTENT_END without later text→Done(""), real ERROR→Error(message); hide kFbHideUs after RUN_END.
- [ ] Tests: `StartsAfterFreeHold`, `NoStartWhenDisabled`, `ResponseOkStreams`, `StartErrorBacksOff`, `StartTimeoutBacksOff`, `RunEndRestarts`, `SttEndStopsAudio`, `BenignErrorIgnored`, `FatalWakeErrorHalts`, `UnsubscribeResets`, `BusyStopsRun`, `FeedbackSequence`, `FeedbackHides`.
- [ ] Fail → implement → pass → mutate → restore. Commit `feat(voice): assist run state machine`.

### Task 6: voice_assist module, pref, HA switch, settings switch

**Files:** Create `main/app/voice_assist.{h,cpp}`; modify `main/sys/prefs.{h,cpp}`, `main/app/ha_api.cpp`, `main/ui/ui_settings.cpp`, `main/sys/i18n.h`, `main/sys/lang/{fr,en}.h`, `main/main.cpp`, `main/CMakeLists.txt`.

**Interfaces — Produces:**
- `prefs::voice_assistant()` / `prefs::set_voice_assistant(bool)` (NVS key `voice`, default false).
- `void voice_assist::init();` (after `ha_api::init`), `[[nodiscard]] bool voice_assist::streaming();`, `[[nodiscard]] voice_logic::Fb voice_assist::feedback(char *text, size_t cap, uint32_t *seq);`.
- `ha_api` passes `VoiceHooks` that forward into `voice_assist` (queue of `EventMsg`, depth 8).
- Task `voice_mic`, core 1, prio 3, 8 KB PSRAM-capable stack: loop 32 ms reads (512 samples) while `wants_wide()`, else 50 ms sleep; `audio_free` = `audio_pipeline::idle() && !ringtone::is_ringing() && !camera_session::active() && !mic_session::active() && !ota_ctrl::in_progress()`; veto = `!audio_free`; back to 8 kHz when leaving wide.
- i18n keys: `kSettingsVoice` ("Assistant vocal"/"Voice assistant"), `kHaEntVoice` (same), `kVoiceListening` ("Je vous écoute…"/"Listening…"), `kVoiceError` ("Assistant indisponible"/"Assistant unavailable"), `kVoiceDone` ("C'est fait"/"Done").
- [ ] Build; host tests still green (i18n compile checks). Commit `feat(voice): mic streaming task, setting and HA switch`.

### Task 7: UI — overlay + status-bar mic icon + screen wake

**Files:** Modify `main/ui/ui.{h,cpp}`, `main/ui/ui_weather_v3.cpp`.
- [ ] Mic label (`ui::icon::kMic`, `montserrat_fr_24`) after `s_net_ha` in both bars; hidden unless `voice_assist::streaming()`; updated in `update_net_locked` on change only.
- [ ] Overlay on `lv_layer_top()`: rounded box bottom-centre, shown from an LVGL timer (200 ms) polling `voice_assist::feedback()` seq; skipped while `camera_session::active()`. Text: Listening → `kVoiceListening`; Heard → recognised text; Done → HA text or `kVoiceDone`; Error → `kVoiceError` + message.
- [ ] On Listening, if `!display_on()` → `restore_backlight()`.
- [ ] Build; commit `feat(ui): voice feedback overlay and mic indicator`.

### Task 8: Docs + final build

- [ ] `docs/server-setup.md`: HA section (satellite, pipeline, openWakeWord custom "Hé Maison", Speech-to-Phrase, floor "étage", sentence trigger), and how to read the switch-duration log line.
- [ ] `docs/hardware-notes.md`: codec rate switch note. `docs/architecture.md`: module list.
- [ ] Full `idf.py build`, host tests green; commit.
