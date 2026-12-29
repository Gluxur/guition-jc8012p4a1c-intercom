#pragma once

// ESPHome native API server: makes the board a regular "ESPHome device" for
// Home Assistant, without ESPHome itself. HA's ESPHome integration discovers
// it over mDNS, lists its entities, receives their states and sends commands;
// the board can in turn call HA actions and read their responses (weather
// forecast, calendar events) without a long-lived access token.
//
// Transport: TCP 6053, Noise_NNpsk0_25519_ChaChaPoly_SHA256 once HA has
// provisioned a key (it does so by itself on first contact, then the key
// lives in NVS); plaintext is accepted only while no key is set, like ESPHome.
//
// This module knows nothing about the intercom: entities are described by
// the caller (app/ layer) as a table of plain function pointers.

#include <cstddef>
#include <cstdint>

#include "sys/i18n.h"

namespace esphome_voice {
struct EventMsg;
}

namespace esphome_api {

enum class Kind : uint8_t {
  kBinarySensor,
  kSensor,
  kTextSensor,
  kSwitch,
  kNumber,
  kSelect,
  kButton,
  kLight,  // brightness-only light (the screen backlight)
  kUpdate, // firmware update: HA's Settings -> Updates card, "Install" button
  kText,   // free text field on the device page (config: entity ids)
};

// Values of api.proto's EntityCategory.
enum class Category : uint8_t { kNone = 0, kConfig = 1, kDiagnostic = 2 };

// kUpdate state, filled by Entity::get_update. Strings NUL-terminated, empty
// = absent. HA shows "update available" when `latest` differs from `current`
// (exactly equal = up to date; versions it cannot order = available).
struct UpdateState {
  bool in_progress = false;
  float progress = -1; // 0..100, < 0 = unknown (indeterminate bar)
  char current[32] = {};
  char latest[32] = {};
  char title[48] = {};
  char summary[256] = {};     // release notes shown by HA (<= 255 bytes)
  char release_url[160] = {}; // "Read release announcement" link
};

// One HA entity. Only the members relevant to `kind` are read; the others
// stay at their defaults. Getters and setters run in the API server task
// (core 0, 12 KB stack in PSRAM): they may touch NVS, never block for long.
struct Entity {
  Kind kind;
  const char *object_id; // stable: HA derives the entity's unique_id from it
  // Display name, from the language files (sys/lang/*.h): HA shows it in the
  // UI language fixed at boot. Renaming only changes the friendly name; the
  // entity_id HA built at first sight stays.
  i18n::Str name;
  const char *icon = nullptr; // "mdi:..."
  const char *device_class = nullptr;
  const char *unit = nullptr;
  Category category = Category::kNone;
  // kNumber
  float min = 0, max = 0, step = 1;
  // kSensor
  int8_t accuracy = 0;
  // kSelect
  // Either `options` (values identical in every language: ids such as page
  // names) or `option_names` (translated labels). get_text/set_text must
  // speak the same list as the one announced.
  const char *const *options = nullptr;
  const i18n::Str *option_names = nullptr;
  uint8_t option_count = 0;
  // State. kBinarySensor/kSwitch: get_bool; kSensor/kNumber: get_float (NAN
  // = unknown); kTextSensor/kSelect: get_text; kLight: get_bool (on) and
  // get_float (brightness 0..1). nullptr = no state pushed.
  bool (*get_bool)() = nullptr;
  float (*get_float)() = nullptr;
  void (*get_text)(char *out, size_t cap) = nullptr;
  // Commands from HA. kSwitch: set_bool; kNumber: set_float; kSelect:
  // set_text (one of `options`); kButton: press.
  void (*set_bool)(bool) = nullptr;
  void (*set_float)(float) = nullptr;
  void (*set_text)(const char *) = nullptr;
  void (*press)() = nullptr;
  // kLight: `state` -1 = unchanged, 0 = off, 1 = on; `brightness` 0..1 or
  // NAN = unchanged.
  void (*set_light)(int state, float brightness) = nullptr;
  // kUpdate: get_update fills the state; update_cmd(true) = install,
  // update_cmd(false) = check for a new version.
  void (*get_update)(UpdateState *out) = nullptr;
  void (*update_cmd)(bool install) = nullptr;
  // kText: longest value HA lets the user type (get_text / set_text), and an
  // optional regex HA checks before sending (text.set_value refuses with an
  // error otherwise).
  uint8_t max_len = 64;
  const char *pattern = nullptr;
  // get_*() reads the SD card: skipped while `Config::busy` says so.
  bool sd_touching = false;
  // Still refreshed every 30 s while `Config::busy` (e.g. the in-call state).
  bool refresh_when_busy = false;
};

// Voice Assistant (Assist satellite, audio over the API connection). All
// callbacks run in the server task: copy, never block.
struct VoiceHooks {
  // A client subscribed with API audio (true), or unsubscribed / went away
  // (false). Only one client holds the subscription at a time, like ESPHome.
  void (*on_subscribe)(bool subscribed) = nullptr;
  // VoiceAssistantResponse to voice_start(): ok = no error and port 0 (audio
  // over the API; a UDP port is not supported and counts as a failure).
  void (*on_response)(bool ok) = nullptr;
  void (*on_event)(const esphome_voice::EventMsg &ev) = nullptr;
};

struct Config {
  const char *name;          // mDNS host and node name: [a-z0-9-], <= 31
  const char *friendly_name; // shown by HA
  const char *project_version;
  const Entity *entities;
  size_t entity_count; // <= kMaxEntities
  // During a call: no periodic refresh, no SD-touching getter. Explicit
  // publish() still goes out (presence, in-call state).
  bool (*busy)() = nullptr;
  // Called once per client when it subscribes to HA actions (in the server
  // task). Lets the app fire its first action calls as soon as possible.
  void (*on_ha_ready)() = nullptr;
  // A state pushed by HA for an entity requested with watch_ha_state(), in
  // the server task. NUL-terminated copies; `attribute` is "" for the state
  // itself. HA also keeps sending ids that were replaced in a slot until the
  // connection drops: the callee filters by id.
  void (*on_ha_state)(const char *entity_id, const char *attribute,
                      const char *state) = nullptr;
  // Non-null: the device announces itself as a voice assistant (HA then
  // creates an Assist satellite entity for it).
  const VoiceHooks *voice = nullptr;
};

inline constexpr size_t kMaxEntities = 64;

// Starts the mDNS advertisement and the server task. Call once, after
// Wi-Fi is initialised (it can still be down: the server simply waits).
// `cfg` and everything it points to must outlive the program.
bool start(const Config &cfg);

// Pushes the current state of `object_id` to every subscribed client within
// ~100 ms. Safe from any task; cheap (sets a bit).
void publish(const char *object_id);

// True while at least one client (normally HA) is subscribed to states.
[[nodiscard]] bool connected();

// True once Home Assistant has provisioned an encryption key (kept in NVS).
// Before that nobody has adopted the board yet: "HA absent" is the expected
// state, not a failure worth a reboot or a rollback.
[[nodiscard]] bool provisioned();

// dbg_log line sink: forwards log lines to clients that subscribed to logs
// (HA's "subscribe to logs" option, `aioesphomeapi-logs`, ...). Called from
// any task in the logging path: only copies into a ring, never blocks.
void log_line(const char *line, size_t len);

// --- Home Assistant states -------------------------------------------------

inline constexpr size_t kMaxHaWatches = 6;

// Asks every connected HA (and every later one) to push the state of
// `entity_id`, now and on each change, to Config::on_ha_state. Slot-based so
// a reconfigured entity replaces the old one. Empty id = slot cleared. The id
// is copied (<= 127 characters). `attribute` (<= 63 characters, empty = the
// entity state) asks for one attribute instead. Safe from any task.
void watch_ha_state(uint8_t slot, const char *entity_id,
                    const char *attribute = "");

// --- Home Assistant actions -------------------------------------------------

struct Kv {
  const char *key;
  const char *value;
};

// `ok` false: HA reported an error, refused the call (the device option
// "Allow the device to perform Home Assistant actions" is off), or no answer
// within 20 s. `json`/`len`: the response body, valid during the callback
// only, NOT NUL-terminated: {"response": <action response or template>}.
using ActionDone = void (*)(void *ctx, bool ok, const char *error,
                            const char *json, size_t len);

// Queues `service` ("weather.get_forecasts") with string `data`, asking for
// its response. `response_template`: optional Jinja rendered by HA with the
// variable `response` (and the usual template functions: states(),
// state_attr()...), to reshape or shrink the payload. All strings are copied.
// Returns false if no client is subscribed to actions or the queue is full;
// otherwise `done(ctx, ...)` is called exactly once, in the server task.
// `wants_response` false: for actions that return no data (cover.open_cover):
// HA rejects those when a response is requested. `done` still gets exactly
// one call, with `json` nullptr; `response_template` is ignored.
bool call_action(const char *service, const Kv *data, size_t n,
                 const char *response_template, ActionDone done, void *ctx,
                 bool wants_response = true);

// Fires the HA event `name` (must start with "esphome."; HA adds the
// device_id) with string `data`. Fire and forget, no answer. Needs no HA
// option. Returns false if the name is invalid or the queue is full.
bool fire_event(const char *name, const Kv *data, size_t n);

// Blocking variant for fetch tasks: waits for the answer and copies the body
// into `out` (NUL-terminated). Returns false on any failure, including a body
// of `cap` bytes or more. Never call it from the server task itself.
bool call_action_sync(const char *service, const Kv *data, size_t n,
                      const char *response_template, char *out, size_t cap,
                      size_t *len);

// --- Voice assistant ---------------------------------------------------------

// Asks HA to start a pipeline run (VoiceAssistantRequest start). `flags`:
// esphome_voice::kRequestUseWakeWord = HA runs ITS wake word stage first;
// kRequestUseVad alone = the tablet already heard `wake_word_phrase`, HA
// starts at STT. Answer through VoiceHooks::on_response. Safe from any task;
// false if no client holds the voice subscription.
bool voice_start(uint32_t flags, const char *wake_word_phrase);

// Ends the current run (VoiceAssistantRequest start = false) and drops the
// audio not sent yet. Safe from any task.
void voice_stop();

// Copies 16 kHz s16le mono samples for the current run; the server task
// sends them as VoiceAssistantAudio. Returns the samples accepted (fewer
// when the ring is full: the network is late, the oldest audio must not be
// delayed further). Safe from any task, never blocks.
size_t voice_audio(const int16_t *pcm, size_t samples);

[[nodiscard]] bool voice_subscribed();

} // namespace esphome_api
