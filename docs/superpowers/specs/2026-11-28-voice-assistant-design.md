# Voice assistant (Home Assistant Assist satellite) — design

Date: 2026-11-28. Status: awaiting approval.

## Intent

Say a command in the room and have Home Assistant run it, without touching
the tablet: "Hé Maison, ferme les volets à l'étage", "Hé Maison, je vais me
coucher" (starts a scene). The tablet becomes a regular Assist satellite for
HA, like a Voice PE, but only for listening: HA does the wake word, the
speech-to-text and the intent on the NUC. The tablet shows what was
understood and whether it worked.

## Goals

- The tablet streams its microphone continuously to HA while idle; HA runs
  openWakeWord with a custom "Hé Maison" model and the Assist pipeline.
- On-screen feedback, on every idle page (weather, home, settings...):
  listening, the recognised text, the result (HA's response text, or an
  error).
- Voice commands work for anything Assist handles: built-in intents (covers
  by floor/area) and custom sentence triggers (scene "coucher").
- No impact on calls: the assistant stops before the ringtone or a call takes
  the codec, and comes back after.
- Can be turned off (privacy) from the tablet and from HA.

## Non-goals

- Spoken answers (TTS playback), announcements, timers, "continue
  conversation". Screen feedback only, by explicit choice.
- Wake word on the tablet (microWakeWord / WakeNet). Kept as a later option if
  the permanent stream turns out to be a problem; the API messages built here
  stay the same in that case.
- Voice during a call, or a voice command that answers the door.
- Multi-microphone / beamforming, noise suppression on the tablet.

## Anti-goals

- Any change to the call audio path (8 kHz capture, AEC, half-duplex, G.711,
  DMA depth): it is tuned and measured on hardware.
- Any delay on the doorbell: a ring must still be heard immediately.
- Blocking the ESPHome API server task, the MJPEG drain or `peer_loop`.
- Streaming the microphone when the user turned the assistant off, or while
  no HA client asked for it.

## Constraints (found in the code / protocol)

- The ES8311 runs at **8 kHz** (`kAudioSampleRate`, `components/bsp/bsp.cpp:171`):
  capture, playback, AEC, ringtone (`ring.wav` must be 8 kHz). HA's Assist
  pipeline and openWakeWord expect **16 kHz, 16-bit mono PCM**. Upsampling
  8 kHz would lose everything above 4 kHz.
- I2S is full duplex on one clock: changing the rate also changes playback.
  `aud_render` (core 1) plays the ringtone outside calls through `play_pcm`.
- `set_mic_reference()` note in `bsp.h`: RX reconfiguration only from the task
  that reads the mic, never during a read. Same rule for a rate change.
- ESPHome API server (`net/esphome_api.cpp`): one task, core 0, 12 KB PSRAM
  stack, `select()` with a 100 ms timeout, one shared TX buffer of 4 KB
  (`kTxCap`). Other tasks hand work to it through queues/rings (actions
  queue, log ring) — the audio must follow the same pattern.
- API version announced stays 1.13 (CLAUDE.md §4): feature flags therefore go
  in `DeviceInfoResponse.voice_assistant_feature_flags` (field 17), not in
  `DeviceCapabilitiesResponse` (1.15+).

### Protocol (checked against esphome `dev` api.proto, 2026-11-28)

"Device" = the tablet (ESPHome calls it the server).

| Message | id | Direction | Fields used |
|---|---|---|---|
| DeviceInfoResponse | 10 | device → HA | `voice_assistant_feature_flags = 17` (uint32) |
| SubscribeVoiceAssistantRequest | 89 | HA → device | `subscribe = 1` (bool), `flags = 2` (uint32; NOT a transport hint: aioesphomeapi sends API audio as `1 << 2` while the proto says 1 — accept any `subscribe = true`, like ESPHome) |
| VoiceAssistantRequest | 90 | device → HA | `start = 1`, `conversation_id = 2`, `flags = 3` (`USE_VAD = 1`, `USE_WAKE_WORD = 2`), `audio_settings = 4`, `wake_word_phrase = 5` |
| VoiceAssistantResponse | 91 | HA → device | `port = 1` (0 = audio over the API), `error = 2` |
| VoiceAssistantEventResponse | 92 | HA → device | `event_type = 1`, repeated `data = 2` {`name = 1`, `value = 2`} |
| VoiceAssistantAudio | 106 | both | `data = 1` (bytes), `end = 2` |

Feature flags (esphome `voice_assistant.h`): `VOICE_ASSISTANT = 1`,
`API_AUDIO = 4`. We announce exactly `1 | 4` (no SPEAKER, TIMERS, ANNOUNCE).

Events used (`VoiceAssistantEvent`): `ERROR 0` (data `code`, `message`),
`RUN_START 1`, `RUN_END 2`, `STT_START 3`, `STT_END 4` (data `text`),
`INTENT_START 5`, `INTENT_END 6`, `TTS_START 7` (data `text` = HA's response
sentence), `WAKE_WORD_START 9`, `WAKE_WORD_END 10`, `STT_VAD_START 11`,
`STT_VAD_END 12`. Others are ignored.

ESPHome reference behaviour (`voice_assistant.cpp`), which we mirror:

- Start: `VoiceAssistantRequest{start=true, flags=USE_WAKE_WORD}`. HA answers
  `VoiceAssistantResponse`: `error` → failed; `port == 0` → stream audio as
  `VoiceAssistantAudio` messages over the API connection.
- Audio: 16 kHz s16le mono, chunks of 512 samples (32 ms, 1024 bytes) in
  `data`; HA re-chunks, size is not critical.
- After `RUN_END` the device stops sending and, in continuous mode, starts a
  new pipeline (new `VoiceAssistantRequest`).
- `ERROR` with code `wake-word-timeout`, `wake_word_detection_aborted` or
  `no_wake_word`: not an error, wait for `RUN_END`. `wake-provider-missing` /
  `wake-engine-missing`: HA has no wake word set up — stop and do not retry
  until the next subscription (otherwise we loop).
- Unsubscribe (`subscribe=false`) or client disconnect: stop streaming,
  forget the run.

## Approaches

The wake word placement was settled first: **in HA** (openWakeWord on the
NUC), chosen over microWakeWord on the tablet because the firmware stays a
plain audio streamer and the model can be retrained without reflashing; the
cost is a permanent 32 KB/s stream (≈ 3 % of the MJPEG rate) and HA load,
which the NUC handles.

Then the 8 kHz / 16 kHz problem:

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Switch the codec rate by use: 16 kHz while the assistant listens, back to 8 kHz before the ringtone or a call, 16 kHz again after | Call path untouched. Cost: a reconfiguration (tens of ms, to measure) on the ring path, and an arbitration so nothing reads/plays during the switch |
| B | Codec always 16 kHz, decimate for AEC/G.711, upsample playback and ringtone | One configuration, but rewrites the tuned call path; more CPU during calls |
| C | Keep 8 kHz, upsample to HA | Nothing to change in the codec, but wake word and STT lose all content above 4 kHz ("s" of "Maison"); reliability unknown |

The user picked **A**.

## Design

### Firmware

1. **`bsp::Bsp` — sample-rate switch.** New method to reconfigure the I2S
   clock (both channels) and the ES8311 sample rate between 8 kHz and 16 kHz.
   Contract: called only while nobody reads or plays (the caller guarantees
   it, see arbitration). 8 kHz stays the boot default, so every existing user
   keeps its rate until the assistant switches.
2. **`net/esphome_api` — voice messages.** Announce feature flags `1|4` in
   DeviceInfo. Handle `SubscribeVoiceAssistantRequest`,
   `VoiceAssistantResponse`, `VoiceAssistantEventResponse` (and ignore
   incoming `VoiceAssistantAudio`). Send `VoiceAssistantRequest` and
   `VoiceAssistantAudio`. The module stays generic: it exposes a small C++
   API (subscribe/start/stop callbacks, `send_audio()` that copies into a
   ring drained by the server task, like the log ring) and knows nothing of
   the codec or the UI. Only one client at a time may hold the voice
   subscription, like ESPHome.
3. **`app/voice_assist` — new module.** Owns a mic task (core 1 —
   builder to justify/measure; `aud_render` and `peer_loop` are already
   there) and the run state machine:
   `Off → Idle (subscribed, waiting) → Starting → Streaming → back to
   Starting on RUN_END`. Reads 16 kHz PCM through `Bsp::read_pcm()`, pushes
   32 ms chunks to `esphome_api`. Pure decision logic (state transitions on
   events / error codes / arbitration requests) in a separate
   `app/voice_assist_logic.cpp` for host tests.
4. **Arbitration with ringtone and calls.** `voice_assist` exposes a
   release/resume pair. Release: the mic task stops reading, switches the
   codec back to 8 kHz, sends `VoiceAssistantAudio{end}` / stops the run,
   then returns. Called before `ringtone::start()` (all call sites in
   `main.cpp` and the UI test button), before `camera_session` /
   `mic_session` start. Resume when no ringtone plays and no session is
   active. Requirement: release must be bounded and short enough that the
   ring is not noticeably delayed. **Budget (user-approved): < 50 ms added
   between ring trigger and audible ringtone, no audible click.** The plan
   starts with a go/no-go spike of the rate switch alone (on target) before
   any protocol or UI work. **Fallback if the spike misses the budget:** do
   not switch at ring time; play the ringtone upsampled to 16 kHz while it
   rings, and switch to 8 kHz only when the call is answered (`mic_session`
   goes live) — the call path itself stays at 8 kHz either way.
   `ring_cb` runs in the ESPHome API server task, which is also the task
   that sends the audio: release must not block that task waiting on
   itself (e.g. release is a request; the mic task does the switch and then
   starts the ringtone, or equivalent — builder's design, deadlock-free).
   Paused during **any** `camera_session` (ring, call, or just viewing the
   camera, e.g. gate look) — my call: video open = assistant off, which
   protects the MJPEG budget and keeps one simple rule. Also paused during
   OTA (`ota_ctrl::in_progress()`).
5. **On-screen feedback — `ui/` overlay.** Small LVGL overlay above the
   current page (not during streaming/`direct_mode`):
   - `WAKE_WORD_END` / `STT_START`: "listening" state.
   - `STT_END`: the recognised text.
   - `TTS_START` text (HA's answer, e.g. "Volets fermés"), or a success mark
     after `INTENT_END` if no text comes.
   - `ERROR` (real errors only): short error message.
   - Hides itself a few seconds after `RUN_END`.
   If the screen is in standby, the wake word turns the backlight on (my
   call: otherwise the feedback is invisible). Every `lv_*` call from
   outside the LVGL task in an explicit `LvglLock` block. All texts through
   `i18n::Str` (fr + en).
6. **"Mic live" indicator (user decision).** A microphone icon in the top
   status bar, next to the existing Wi-Fi and HA-link icons (`s_net_wifi` /
   `s_net_ha`, present in both `ui/ui.cpp` and `ui/ui_weather_v3.cpp`),
   visible whenever audio is actually being streamed to HA. Glyph:
   `icons::kMic` (`ui/icons.h`, U+F130). Hidden when the assistant is off,
   paused, or HA is not subscribed. Updated from the existing net timer, not
   per audio chunk.
7. **On/off.** A `prefs` comfort setting "voice assistant" (NVS `ui_prefs`,
   applied live): a switch in the tablet settings and a `kSwitch` entity
   (category config) in `app/ha_api.cpp`. **Default off** (my call: the mic
   must not start streaming after an OTA without the user deciding it).
   Off = no streaming even if HA is subscribed.

### Home Assistant side (documentation, `docs/server-setup.md`)

- After the OTA, HA's ESPHome integration shows an Assist satellite entity
  for the tablet. Pick the pipeline (language fr).
- Pipeline: wake word engine openWakeWord (add-on / Wyoming on the NUC) with
  a custom "Hé Maison" model; STT Speech-to-Phrase (fixed commands, fast,
  French) or Whisper if free sentences are wanted.
- "ferme les volets à l'étage": built-in `HassTurnOff` on covers, which needs
  "étage" to be a floor or area in HA.
- "je vais me coucher": automation with a sentence (conversation) trigger
  that activates the scene.
- How to train the "Hé Maison" model (openWakeWord training notebook,
  synthetic French voices) — link and steps, no model committed here.

### Tests

- Host (`test/`): protobuf encoding/decoding of the new messages with
  hand-written byte vectors from the proto field numbers (not produced by the
  code under test); the `voice_assist_logic` state machine (RUN_END restart,
  benign vs fatal error codes, release during a run, unsubscribe).
- On target (`test_apps/`): codec 8 → 16 → 8 kHz switch, read and play still
  work after each switch, and its duration.
- Mutation check on each new suite (CLAUDE.md §5).

### Measurements to report

Pass criterion (my call): with the assistant on, idle `CPU:`, and in-call
`MJPEG` `recv`/`drop`/KB/s, stay at the current baseline within run-to-run
noise; ring delay within the 50 ms budget above.


- `CPU:` and `MJPEG` log lines with the assistant off vs on (idle on the
  weather page), and that a call right after a voice command has normal
  `recv`/`drop`/KB/s.
- Time from ring trigger to ringtone audible, before vs after.
- Wi-Fi: the 32 KB/s stream must not disturb the call when it stops at ring.

## Left to the builder

- Exact Bsp API shape for the rate switch and how the I2S channels are
  reconfigured (disable → reconfig clock → enable, ES8311 fs) — from the real
  ESP-IDF / esp_codec_dev headers.
- How the server task is woken for audio (shorter `select` timeout, a
  wake-up socket, or batching per loop) — latency target: the wake word
  stage tolerates ~100 ms, but the TX path must not starve other messages.
- Task core/priority/stack for the voice mic task, justified by measurement.
- Overlay look and placement (consistent with the existing pages), and the
  exact `noise_suppression_level`/`auto_gain` values sent (0 = none is fine:
  HA does its own processing).
- Naming of the new i18n keys, prefs key, HA switch `object_id` (stable once
  chosen: changing it creates a new entity in HA).
