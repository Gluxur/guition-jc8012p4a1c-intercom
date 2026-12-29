# On-device wake word (microWakeWord) — design

Date: 2026-11-29. Status: approved in conversation ("ok pour A", "go pour
implementation quand le plan est prêt").

## Intent

The tablet detects "Alexa" itself with a microWakeWord model, instead of
streaming the microphone continuously to Home Assistant for openWakeWord.
Only after the wake word does audio go to HA, which starts its pipeline at
speech-to-text.

Why, from the user's tests on 2026-11-29:

- openWakeWord's `alexa` misses the user's voice with the TV on (scores 0.19
  and 0.12 for two clear "Alexa", threshold 0.5) and fires on TV audio (0.68).
  No threshold separates them.
- microWakeWord's `alexa` (v2, Apache-2.0) on the same clips: 0.941, 0.988,
  0.994 for the three "Alexa", 0.004 for the TV clip; zero detections on
  ~25 min of other recorded room/TV audio; it finds the user's three missed
  "Alexa" in the long recording at the right times.
- Continuous streaming is what made the SDIO resets frequent (beta.7
  `last_words`). Streaming only after the wake word removes that load. It is
  also better for privacy: nothing leaves the tablet before "Alexa".

## Goals

- Local detection of "Alexa" while the assistant is enabled and the audio path
  is free (same conditions as today: no ringtone, call, camera session, OTA).
- On detection: open an HA run with `flags = USE_VAD` (no `USE_WAKE_WORD`), so
  HA starts at STT; send `wake_word_phrase` = the model's wake word.
- The command spoken right after "Alexa" is not lost: audio from the detection
  onwards is buffered until HA accepts the run, then sent first.
- Model is a replaceable file: built-in `alexa` embedded in the firmware, an
  optional override on the SD card, so a better house name can be trained and
  dropped in later without a new firmware.
- Diagnostics in the log: inference time, best score per 30 s, detection score.

## Non-goals

- Several wake words at once, choosing the wake word from HA (ESPHome's
  `VoiceAssistantConfigurationRequest`), a "stop" word.
- Training a custom model (later, separate work).
- TTS playback (still screen feedback only, as in the 2026-11-28 design).

## Anti-goals

- No code copied from ESPHome (C++ is GPLv3; the firmware is MIT and links
  binary-only Espressif libraries). ESPHome may be read as a reference for
  behaviour only. Libraries used must be Apache/MIT.
- No regression of calls: the codec rules and `audio_free()` are unchanged.
- No new SRAM pressure without a measurement (PSRAM first).

## Constraints

- ESP-IDF 6.0.1, ESP32-P4 (pre-v3 silicon), CLAUDE.md rules (no
  `ESP_ERROR_CHECK`, RAII, host tests for pure logic, no SD I/O on hot paths,
  every new `.cpp` in `SRCS`, deps in `idf_component.yml` + `REQUIRES`).
- Libraries: `espressif/esp-tflite-micro` (1.4.x, supports P4 and IDF 6.0;
  ESPHome pins 1.4.1), `esphome/esp-micro-speech-features` 1.2.3 (Apache-2.0,
  fork of TFLM microfrontend: `FrontendState`, `FrontendProcessSamples`).
- Model `alexa.tflite` v2 manifest: `probability_cutoff 0.9`,
  `sliding_window_size 5`, `feature_step_size 10`, `tensor_arena_size 22348`.
  Source: esphome/micro-wake-word-models (Apache-2.0); NOTICE kept.
- Features must match what the model was trained on: 16 kHz mono, 30 ms
  window, 10 ms step, 40 mel channels, 125–7500 Hz, noise reduction, PCAN,
  log scale — the microWakeWord/pymicro-features settings. Feature→int8 uses
  the input tensor's own scale/zero-point: `q = round(x / scale + zp)`,
  clamped.
- Ops to register (streaming models): CallOnce, VarHandle, Reshape,
  ReadVariable, StridedSlice, Concatenation, AssignVariable, Conv2D, Mul, Add,
  Mean, FullyConnected, Logistic, Quantize, DepthwiseConv2D, AveragePool2D,
  MaxPool2D, Pad, Pack, SplitV. Streaming state needs a resource-variable
  arena.
- HA protocol (aioesphomeapi `VoiceAssistantRequest`): `start=1`, `flags=3`,
  `audio_settings=4`, `wake_word_phrase=5` (string). HA:
  `start_stage = WAKE_WORD if flags & USE_WAKE_WORD else STT`.

## Approaches

- **A. microWakeWord via esp-tflite-micro + micro-speech-features (chosen).**
  Only option measured on the user's voice and TV; models can be self-trained
  later. Cost: two new dependencies and glue code.
- B. Espressif WakeNet (`esp-sr`, already a dependency, `wn9_alexa`). Less code,
  but never measured on the user's clips (runs only on target), and custom
  words go through Espressif.
- C. Keep openWakeWord in HA, tune threshold. Ruled out by the scores above.

## Design

### Modules

- `main/app/wake_word_logic.{h,cpp}` (pure, host-tested): sliding-window mean
  over the last N probabilities, cutoff compare, refractory after a detection
  (window refilled before the next one can fire), int8 quantization of one
  feature value, manifest JSON parse (wake word, cutoff, window, step, arena)
  with defaults and range checks.
- `main/app/wake_word.{h,cpp}` (target): owns the frontend state, the TFLM
  interpreter, the arena(s), the model bytes. API: `init()` at boot (loads SD
  override or built-in model), `process(const int16_t *pcm, size_t n)` →
  `true` on detection, `reset()`, `ready()`, `phrase()`, stats accessors.
  Called from the voice mic task only (no locking).
- Embedded model: `main/models/alexa.tflite` + `alexa.json` + `NOTICE`, via
  `EMBED_FILES` (binary symbols `_binary_alexa_tflite_start/_end`, `extern "C"`
  after includes).
- SD override: `/sdcard/wakeword/model.tflite` + `model.json`, read once in
  `init()` into PSRAM. Missing or invalid → built-in, with a log line.

### Voice flow

- `voice_logic::Machine` gains a local-detection mode. While enabled, free and
  subscribed, it sits in a new `kListening` state: the codec is at 16 kHz,
  the mic task feeds frames to `wake_word::process()`, nothing is sent.
- Detection → `Action::kStart`; the request carries `flags = USE_VAD` and
  `wake_word_phrase`. From the detection on, frames go into a pre-roll buffer
  (≈ 1.5 s, PSRAM) until the response; on accept the buffer is flushed to HA
  first, then live audio. On refusal/timeout the buffer is dropped.
- During a run no inference. After `RUN_END` (or error) → back to
  `kListening` after the usual small delay; `wake_word::reset()` so stale
  state cannot re-fire.
- If the model fails to load at boot, the machine runs in the current mode
  (HA wake word, continuous streaming), so the feature never disappears.
- `kHalted` ("HA has no wake word engine") only applies to the HA mode.
- Status-bar mic icon keeps its meaning: audio actually going to HA
  (`streaming()`); local listening shows nothing, like a Voice PE.

### Diagnostics

- Every 30 s while listening: `ww: écoute 30 s : meilleur score 0.xx,
  inférence moy X us / max Y us`.
- Detection: `ww: "Alexa" détecté (score 0.xx)`.

## Verification

- Host tests: window/cutoff/refractory, quantization, manifest parse,
  machine transitions (listening → start → streaming → listening; refusal;
  model-less fallback), `encode_request` with `wake_word_phrase`.
- On target (`test_apps`): frontend output on a synthetic signal vs vectors
  computed by pymicro-features; model probability on a fixed feature
  sequence vs pymicro-wakeword. No user voice in the repository.
- Live: user says "Alexa" with the TV on; log shows detection score and HA
  run; inference time measured from the 30 s log; MJPEG call throughput
  unchanged.

## Left to the builder

- Exact pre-roll size, inference task placement (stay in `voice_mic` unless
  the measured inference time breaks the 32 ms frame budget), arena location
  (PSRAM first; internal SRAM only if measured too slow).

## Measured while designing (2026-11-29)

- Frontend config that reproduces pymicro-features **bit for bit** on a user
  clip (host build of esp-micro-speech-features 1.2.3): window 30 ms, step
  10 ms, 40 channels, 125–7500 Hz, noise reduction 10 / 0.025 / 0.06 / 0.05,
  PCAN on (0.95, 80, 21 bits), log on (shift 6); the library defaults differ
  (25 ms, 32 channels, PCAN off). Float feature = `uint16 × 0.0390625`.
- `alexa` v2 tensors: input int8, scale 0.10196078, zero point −128, stride 3
  feature frames per inference; output uint8, scale 1/256. Detection = mean
  of the last 5 outputs `> 0.9`. pymicro-wakeword resets the model state
  (reload) after a detection.
- The frontend is plain C: its golden test runs on the host, not on target.
- The board is only reachable by OTA, so `test_apps` cannot be flashed here:
  on-target checks are the live log lines.
