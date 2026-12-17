# Virtual Pet Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new `animal` page where one of 10 characters plays, from the microSD card, the animation of the mood Home Assistant gives it.

**Architecture:** A Node generator (`tools/pet_gen/`) renders 400 animations (10 characters × 40 moods) to JPEG frames packed in `.anim` files. The firmware watches one HA entity (state = mood id, attributes `message`/`reason`), loads `<pet>/<mood>.anim` into PSRAM in one read, and decodes frames with the hardware JPEG engine into an LVGL image at 15 fps while the page is shown. A trigger-based HA template sensor in home-assistant-config computes the mood.

**Tech Stack:** ESP-IDF v6.0.1, C++17, LVGL 9, esp_driver_jpeg, cJSON, GoogleTest (host), Unity (`test_apps/`); Node 24 with `@resvg/resvg-js` and `sharp`, `node:test`; HA Jinja templates checked with Python `jinja2`.

**Spec:** `docs/superpowers/specs/2026-12-17-virtual-pet-design.md`

## Global Constraints

- Branch `feat/virtual-pet` (intercom repo); `feat/pet-mood` in `D:\HomeAssistant\home-assistant-config` for task 13.
- Commits as Gluxur (already configured). No mention of Claude/AI in commits, code, docs (user rule). No `Co-Authored-By` line.
- Frames **640×640**, **15 fps**, loops of **2–4 s** (30–60 frames), JPEG on the pack's solid background colour.
- SD layout: `/sdcard/pets/<pet_id>/pet.json` and `/sdcard/pets/<pet_id>/<mood_id>.anim`.
- Pet ids: `bloup`, `toitou`, `piquou`, `bip`, `minou`, `glacon`, `flotti`, `picot`, `hulu`, `cumulo`.
- The 40 mood ids, in this order (index = position, used everywhere): `shiver`, `sick`, `panic`, `tired`, `impatient`, `dance`, `soaked`, `sweaty`, `snack`, `out_of_breath`, `popcorn`, `homesick`, `swimsuit`, `penguin`, `nauseous`, `worried`, `curious`, `excited`, `sad`, `shush`, `building`, `lost`, `umbrella`, `beanie`, `sunglasses`, `windswept`, `hiding`, `sunset`, `asleep`, `yawn`, `coffee`, `santa`, `pumpkin`, `party`, `new_year`, `prankster`, `lazy`, `hello`, `bored`, `content`.
- Mood entity default `sensor.pet_mood`, editable on the HA device page (object_id `pet_mood_entity`); attributes `message`, `reason`. Unknown / `unknown` / `unavailable` / unset → `content`. HA link lost → last mood stays.
- Missing `<mood>.anim` → `content.anim` → "no animation" text.
- No SD I/O and no pet decoding during a call session (`camera_session::active()`); nothing runs when the page is not shown.
- `CLAUDE.md` rules apply: PSRAM for buffers > 4 KB (64-byte aligned), no `ESP_ERROR_CHECK`, no `ESP_LOGI` per frame, LVGL calls under `bsp::Bsp::LvglLock` outside the LVGL task, every UI text through `i18n::t` with FR and EN, new `.cpp` added to `SRCS` explicitly, French comments explaining the why.
- Each character plays each mood with its own choreography (no shared choreographies; shared drawing helpers are fine).

## Review Focus

1. A corrupt or truncated `.anim` (offset/length past end of file, frame count 0, wrong magic) → the page falls back to `content`, never reads out of bounds. Test in Task 3.
2. Moods arriving faster than files load (HA flaps several times a second) → only the latest requested mood is loaded, no overlapping loads, no leaked buffer. Test in Task 7.
3. A ring while an animation is loading from SD → load aborts or completes without touching SD after the session starts; the call is unaffected. Check in Task 11.
4. SD card removed while the page is open, or no `pets/` folder → clear on-screen message, Settings row disabled, no crash. Check in Task 9 / 10.
5. HA attribute longer than the buffer or split inside a UTF-8 sequence → truncated on a character boundary, never garbage glyphs. Test in Task 4.

## Working on the tablet without the user

The implementer does every on-target step alone, over Wi-Fi (no USB):

- Build with `.\run.ps1` (build only), then flash over Wi-Fi with the file server, as in `docs/maintenance.md` "Over Wi-Fi with the built-in file server": switch on the tablet's "Serveur de fichiers" in HA, `curl -X POST --data-binary @build/esp32_p4_webrtc_cam.bin "http://<ip>/api/up?path=/sdcard/fw_new.bin"`, `curl -X POST "http://<ip>/api/ota?path=/sdcard/fw_new.bin"`, then remove the file. The tablet IP is on its HA device page.
- Copy packs to the card with the same `/api/up?path=/sdcard/pets/<id>/<file>` endpoint (a small loop in `tools/pet_gen/upload.ps1`, created in Task 9).
- See the screen: HA diagnostic button "capture current page" (`screenshot::request_current`) writes `/sdcard/shots/<lang>_<page>.bmp`; download it with the file server and look at it.
- Logs: HA device logs or `aioesphomeapi-logs` (see `docs/maintenance.md`).
- Switch the file server off when a task ends.
- `test_apps/` (Unity) needs USB: tests are written there, but on-target checks in this plan go through the production firmware and screenshots.

**The user reviews the animations once, at the end (Task 15).** Until then, the implementer judges each character in the preview itself and moves on.

---

### Task 1: Generator skeleton, `.anim` writer, build CLI

**Files:**
- Create: `tools/pet_gen/package.json`, `tools/pet_gen/.gitignore` (`node_modules/`, `out/`)
- Create: `tools/pet_gen/src/moods.js`, `tools/pet_gen/src/anim_format.js`, `tools/pet_gen/src/render.js`, `tools/pet_gen/build.js`
- Create: `tools/pet_gen/test/anim_format.test.js`, `tools/pet_gen/test/moods.test.js`
- Modify: `tools/README.md` (section "pet_gen": install, build, copy to card)

**Interfaces:**
- Produces: `MOODS: string[]` (the 40 ids in Global Constraints order); `writeAnim(frames: Buffer[], {width, height, fps}) -> Buffer`; `renderFrame(svg: string, {size, quality}) -> Promise<Buffer>` (JPEG); `pet.json` = `{"id","name":{"fr","en"},"version":1,"size":640,"fps":15,"bg":"#RRGGBB"}`.
- Character module contract (used by Tasks 2 and 14): `export default { id, name:{fr,en}, bg, moods: { [moodId]: { duration: seconds, frame(t: number): string /* inner SVG for viewBox 0 0 640 640 */ } } }`.
- `.anim` layout, little-endian: bytes 0–3 `"PETA"`; u16 version = 1; u16 reserved = 0; u16 width; u16 height; u16 fps; u16 frame_count; then frame_count × (u32 offset from file start, u32 length); then JPEG frames back to back. Header = 16 bytes.

- [ ] **Step 1: Write the failing tests**

`anim_format.test.js`: `writeAnim([Buffer.from([0xFF,0xD8,0xAA]), Buffer.from([0xFF,0xD8])], {width:640,height:640,fps:15})` equals the hand-written byte array: `50 45 54 41 01 00 00 00 80 02 80 02 0F 00 02 00` + `20 00 00 00 03 00 00 00` + `23 00 00 00 02 00 00 00` + `FF D8 AA FF D8`. `writeAnim([], …)` throws. `moods.test.js`: `MOODS.length === 40`, no duplicates, `MOODS[0]==='shiver'`, `MOODS[39]==='content'`, every id matches `/^[a-z_]+$/`.

- [ ] **Step 2: Run and see them fail**

Run: `cd tools/pet_gen && npm install && node --test`
Expected: FAIL (modules missing).

- [ ] **Step 3: Implement `moods.js`, `anim_format.js`, `render.js`, `build.js`**

`render.js`: wrap the inner SVG in `<svg viewBox="0 0 640 640" width="640" height="640">` with a full-size rect of the character's `bg`, rasterise with `@resvg/resvg-js`, encode with `sharp(...).jpeg({quality, chromaSubsampling:'4:4:4'})` (4:4:4 keeps flat-colour edges clean; default quality 85). `build.js --out <dir> [--pet <id>] [--mood <id>]`: loads `src/pets/*.js`, for each mood renders `round(duration*15)` frames at `t = i/15`, writes `<out>/pets/<id>/<mood>.anim` and `pet.json`, prints one line per file with size. `--test-pack` writes `<out>/pets/test/` (name "Test", bg `#ff0000`, all 40 moods = 30 solid `#ff0000` frames) for colour checks on the tablet.

- [ ] **Step 4: Run the tests**

Run: `node --test`
Expected: PASS.

- [ ] **Step 5: Commit**

`git add tools/pet_gen tools/README.md` then `git commit -m "feat(pet): animation generator skeleton and .anim format"`

---

### Task 2: Drawing helpers, preview page, first character (Bloup, 40 moods)

**Files:**
- Create: `tools/pet_gen/src/kit.js` (eyes, mouths, blush, particles: zzz, snow, rain, sweat, confetti, stars; easing `ease(t)`, `loop(t, period)`, `lerp`)
- Create: `tools/pet_gen/src/pets/bloup.js`
- Create: `tools/pet_gen/preview/index.html`, `tools/pet_gen/preview/preview.js`
- Create: `tools/pet_gen/test/pets.test.js`

**Interfaces:**
- Consumes: character module contract and `MOODS` from Task 1.
- Produces: `kit.js` helpers reused by every character; `preview/index.html` that imports `src/pets/*.js` as ES modules and plays every (pet, mood) at 15 fps on the pack background, with a pet selector and mood grid labelled with the ids. Served with `npx http-server tools/pet_gen` (documented in `tools/README.md`).

- [ ] **Step 1: Write the failing test (applies to every pet file)**

`pets.test.js`, for each module in `src/pets/`: `Object.keys(pet.moods)` sorted equals `MOODS` sorted; every `duration` is in `[2, 4]`; `frame(t)` returns a non-empty string for `t` in `{0, duration/2, duration - 1/15}`; `frame(0.5) === frame(0.5)` (deterministic: no `Math.random`, no `Date`); `frame(0) === frame(duration)` modulo loop (the loop closes: compare the strings); `bg` matches `/^#[0-9a-f]{6}$/`; `id` matches the file name.

- [ ] **Step 2: Run and see it fail**

Run: `node --test`
Expected: FAIL (no pet module).

- [ ] **Step 3: Implement `kit.js` and `bloup.js`**

Bloup = the teal blob of the 2026-12-17 mock-up (`.superpowers/brainstorm/1769-1797499564/content/personnages-v2.html`), scaled to 640. 40 choreographies, each written for a blob (it melts when `sweaty`, freezes into an ice cube when `penguin`, stretches into a ribbon when `windswept`…). Accessories per mood (hat, umbrella, popcorn, cake…) drawn in `kit.js` only when shared by several pets.

- [ ] **Step 4: Run the tests and build**

Run: `node --test && node build.js --out out --pet bloup`
Expected: PASS; 40 `.anim` files + `pet.json` under `out/pets/bloup/`, each ≤ 2 MB (print sizes; a file above 2 MB means lowering quality for that mood).

- [ ] **Step 5: Self-review in the preview**

Open the preview (Chrome tools), watch all 40 Bloup moods; each must read as its mood without the label, and loop without a jump. Fix what does not. The user's review comes in Task 15.

- [ ] **Step 6: Commit**

`git commit -m "feat(pet): drawing kit, preview page and Bloup's 40 moods"`

---

### Task 3: `.anim` parser (firmware, host-tested)

**Files:**
- Create: `main/app/pet_anim.h`, `main/app/pet_anim.cpp`
- Create: `test/test_pet_anim.cpp`
- Modify: `main/CMakeLists.txt` (SRCS), `test/CMakeLists.txt` (SRCS)

**Interfaces:**
- Produces:
  ```cpp
  namespace pet_anim {
  struct Info { uint16_t width, height, fps, frame_count; };
  // Validates the whole header and offset table against `len`.
  [[nodiscard]] bool parse(const uint8_t *data, size_t len, Info *out);
  // Frame i of an already-validated buffer; false if i >= frame_count.
  [[nodiscard]] bool frame(const uint8_t *data, size_t len, uint16_t i,
                           const uint8_t **jpeg, size_t *jpeg_len);
  }
  ```

- [ ] **Step 1: Write the failing tests** (byte arrays written by hand in the test, same layout as Task 1)

`ParsesTwoFrames` (the 37-byte example of Task 1: width 640, fps 15, count 2; frame 1 = `{FF D8}`), `RejectsBadMagic`, `RejectsVersion2`, `RejectsZeroFrames`, `RejectsTableBeyondEnd` (count 5, 37 bytes), `RejectsFrameBeyondEnd` (offset+length = len+1), `RejectsOffsetInsideHeader` (offset 4), `RejectsSizeNotMultipleOf16` (width 630), `FrameIndexOutOfRange`.

- [ ] **Step 2: Run them, expect failure**

Run: `pwsh test/run.ps1`
Expected: FAIL (`pet_anim.h` missing).

- [ ] **Step 3: Implement `pet_anim.cpp`** (pure, no ESP-IDF header; read little-endian with explicit byte shifts, not `memcpy` into structs)

- [ ] **Step 4: Run, expect pass; mutate one bound check, expect the matching test to fail, restore**

- [ ] **Step 5: Commit** — `feat(pet): .anim parser`

---

### Task 4: Mood ids and HA value handling (firmware, host-tested)

**Files:**
- Create: `main/app/pet_mood.h`, `main/app/pet_mood.cpp`, `test/test_pet_mood.cpp`
- Modify: `main/CMakeLists.txt`, `test/CMakeLists.txt`

**Interfaces:**
- Produces:
  ```cpp
  namespace pet_mood {
  inline constexpr uint8_t kCount = 40;
  inline constexpr uint8_t kContent = 39;
  extern const char *const kIds[kCount]; // Global Constraints order
  // Unknown, nullptr, "", "unknown", "unavailable" -> kContent.
  [[nodiscard]] uint8_t parse(const char *ha_state);
  // Copies `in` into out[cap], cutting on a UTF-8 character boundary.
  void copy_utf8(const char *in, char *out, size_t cap);
  // Which watched value a pushed state is: kState, kMessage, kReason, kOther
  // (other entity id, or attribute not watched).
  enum class Field : uint8_t { kState, kMessage, kReason, kOther };
  [[nodiscard]] Field classify(const char *watched_id, const char *entity_id,
                               const char *attribute);
  }
  ```

- [ ] **Step 1: Failing tests**

`parse("shiver") == 0`, `parse("content") == 39`, `parse("lazy") == 36`, `parse("Shiver") == 39`, `parse("unavailable") == 39`, `parse(nullptr) == 39`; `kIds` has 40 distinct entries equal to the list in Global Constraints (spelled out in the test); `copy_utf8("J'ai froid…", out, 12)` gives `"J'ai froid"` (the 3-byte `…` does not fit and is dropped whole); `copy_utf8` with cap 1 gives `""`; `classify("sensor.pet_mood","sensor.pet_mood","")==kState`, `…,"message")==kMessage`, `…,"reason")==kReason`, `…,"icon")==kOther`, `("sensor.pet_mood","sensor.old","")==kOther`.

- [ ] **Step 2: Run, expect failure. Step 3: implement. Step 4: run, pass, mutate, restore.**

- [ ] **Step 5: Commit** — `feat(pet): mood ids and HA value handling`

---

### Task 5: Watch HA attributes in the ESPHome API

**Files:**
- Modify: `main/net/esphome_api.h` (`watch_ha_state`, `kMaxHaWatches`), `main/net/esphome_api.cpp` (`Watch`, `send_all_watches`, `flush_watches`)

**Interfaces:**
- Produces: `void watch_ha_state(uint8_t slot, const char *entity_id, const char *attribute = "");` and `inline constexpr size_t kMaxHaWatches = 6;`. `Watch` gains `char attribute[64]`; `SubscribeHomeAssistantStateResponse` gets field 2 (`attribute`) when non-empty. Gate keeps slot 0 unchanged (default argument).

- [ ] **Step 1: Implement** (no host test possible: the writer lives in the I/O module; the encoding of field 2 is a plain `w.str(2, attr)`)

- [ ] **Step 2: Build** — `idf.py build` → no warning added.

- [ ] **Step 3: On target, with HA** — temporarily watch `sun.sun` attribute `elevation` in slot 5 from `app_main`, flash, read the API log: `on_ha_state` receives `entity_id=sun.sun attribute=elevation state=<number>`. Remove the temporary line.

- [ ] **Step 4: Commit** — `feat(api): watch HA attributes`

---

### Task 6: Pet state module, HA entity field

**Files:**
- Create: `main/app/pet.h`, `main/app/pet.cpp`
- Modify: `main/sys/prefs.h/.cpp` (`HaEntity::kPetMood`, default `"sensor.pet_mood"`; `pet_id()` / `set_pet_id(const char*)`, `kPetIdMax = 32`, NVS `ui_prefs`)
- Modify: `main/app/ha_entity_id.h` (`kSensorPattern = "^ *(sensor\\.[a-z0-9_]+)? *$"`), `test/test_ha_entity_id.cpp` (pattern agrees with `normalize` for `sensor`)
- Modify: `main/app/ha_api.cpp` (text entity `pet_mood_entity`, icon `mdi:emoticon-outline`, `Category::kConfig`; `s_cfg.on_ha_state` becomes a local fan-out calling `gate::on_ha_state` then `pet::on_ha_state`; page select options add `"animal"` before `"autre"`)
- Modify: `main/main.cpp` (`pet::init()` right after `gate::init()`), `main/sys/i18n.h`, `main/sys/lang/fr.h`, `main/sys/lang/en.h` (`kHaEntPetMoodEntity`: "Entité humeur animal" / "Pet mood entity")

**Interfaces:**
- Consumes: `pet_mood::*` (Task 4), `watch_ha_state(slot, id, attr)` (Task 5).
- Produces:
  ```cpp
  namespace pet {
  inline constexpr uint8_t kSlotState = 1, kSlotMessage = 2, kSlotReason = 3;
  inline constexpr size_t kTextMax = 96; // bytes incl. NUL
  void init();                              // reads prefs, starts watching
  void set_entity(const char *normalized);  // from the HA device page
  void on_ha_state(const char *entity_id, const char *attribute, const char *state);
  struct Snapshot { uint8_t mood; char message[kTextMax]; char reason[kTextMax]; };
  [[nodiscard]] Snapshot snapshot();        // any task
  [[nodiscard]] uint32_t version();         // bumped on every change
  }
  ```
  Mood starts at `kContent`; HA disconnect does not change it. Setting the entity resets mood to `kContent` and texts to `""`.

- [ ] **Step 1: Failing test** — `test_ha_entity_id`: `SensorPatternAgreesWithNormalize` (same cases as the existing cover/weather tests, domain `sensor`).
- [ ] **Step 2: Run, fail. Step 3: implement all of the above. Step 4: host tests pass; `idf.py build` clean.**
- [ ] **Step 5: On target** — the device page in HA shows "Pet mood entity" = `sensor.pet_mood`; setting an `input_text`… id is refused (pattern), a `sensor.x` id is accepted; log shows the three watches sent.
- [ ] **Step 6: Commit** — `feat(pet): mood state from Home Assistant`

---

### Task 7: Pack access on the SD card

**Files:**
- Create: `main/app/pet_pack.h`, `main/app/pet_pack.cpp` (I/O), `main/app/pet_pack_parse.h`, `main/app/pet_pack_parse.cpp` (pure)
- Create: `test/test_pet_pack_parse.cpp`
- Modify: `main/app_config.h` (`cfg::sd::kPetsDir = "/sdcard/pets"`), `main/CMakeLists.txt`, `test/CMakeLists.txt`

**Interfaces:**
- Produces (pure):
  ```cpp
  namespace pet_pack_parse {
  struct Meta { char name[48]; uint32_t bg_rgb; uint16_t size; uint16_t fps; };
  // pet.json; `fr` selects name.fr else name.en. False on any missing field,
  // size != 640, fps != 15, bg not "#RRGGBB".
  [[nodiscard]] bool meta(const char *json, size_t len, bool fr, Meta *out);
  }
  ```
- Produces (I/O):
  ```cpp
  namespace pet_pack {
  inline constexpr size_t kMaxPets = 16;
  struct Entry { char id[32]; char name[48]; };
  size_t list(Entry *out, size_t max);  // sorted by id, only folders with a valid pet.json
  // Asks the loader task for <pet>/<mood>.anim (fallback content.anim).
  // Only the latest request is served; earlier pending ones are dropped.
  void request(const char *pet_id, uint8_t mood);
  struct Loaded { const uint8_t *data; size_t len; pet_anim::Info info;
                  pet_pack_parse::Meta meta; uint8_t mood; bool fallback; };
  // Takes ownership of the last completed load (nullptr data if none / failed).
  [[nodiscard]] bool take(Loaded *out);
  void release(const uint8_t *data);    // frees a buffer from take()
  void cancel();                        // drop pending request, free pending result
  }
  ```
  Loader = one task (8 KB stack, core 1, priority below LVGL), created by `pet_pack::init()` from `main.cpp`; it skips work while `camera_session::active()`; buffer `heap_caps_malloc(len, MALLOC_CAP_SPIRAM)`; file read in one `fread`; refuses files > 4 MB; validates with `pet_anim::parse` before handing over (Review Focus 1).

- [ ] **Step 1: Failing tests** — `test_pet_pack_parse`: valid json → name "Bloup", bg `0x1b2130`; `fr=false` → English name; missing `bg` → false; `"size":480` → false; `"bg":"red"` → false; truncated json → false.
- [ ] **Step 2: Run, fail. Step 3: implement both modules. Step 4: host pass; build clean.**
- [ ] **Step 5: Flapping test on target (Review Focus 2)** — temporary loop in `app_main` calling `request("bloup", i % 40)` every 50 ms for 10 s, then `take()`: log shows far fewer loads than requests, PSRAM free back to its start value (`sys_stats`) after `release`/`cancel`. Remove the loop.
- [ ] **Step 6: Commit** — `feat(pet): animation packs on the SD card`

---

### Task 8: JPEG decode into a caller buffer

**Files:**
- Modify: `main/app/video_mjpeg.h`, `main/app/video_mjpeg.cpp`
- Create: `test_apps/main/test_pet_decode.cpp`, `test_apps/main/vectors/pet_red_640.jpg` (a 640×640 solid `#ff0000` JPEG made with an image editor or `sharp`, not with the firmware), add to `test_apps/main/CMakeLists.txt`

**Interfaces:**
- Produces:
  ```cpp
  // Decodes `jpeg` (w,h multiple of 16) into `dst` as LVGL RGB565 (RGB order,
  // not the panel's BGR). Refused during a session. `dst` from alloc_frame().
  bool decode_frame(const uint8_t *jpeg, size_t len, uint8_t *dst, size_t cap);
  uint8_t *alloc_frame(size_t bytes, size_t *got); // jpeg_alloc_decoder_mem output buffer
  void free_frame(uint8_t *p);
  ```

- [ ] **Step 1: Failing on-target test** — `decode_frame` on the vector: returns true, pixel (320,320) as RGB565 is within ±1 per channel of `0xF800`; with `video_mjpeg` streaming probe forced true it returns false.
- [ ] **Step 2: Implement** (same `jpeg_decoder_process` as `render_still`, `rgb_order = JPEG_DEC_RGB_ELEMENT_ORDER_RGB`; LVGL wants RGB, the panel path uses BGR). The Unity test stays for a later USB run; it is not run now. **Deviation (as built):** the order is BGR, not RGB (checked on the tablet with the red test pack). The Unity test is written but not linked: `video_mjpeg.cpp` depends on firmware modules that `test_apps` cannot link. It needs the decode extracted into a module without app dependencies (see the file header). Colours are covered by Step 3 on target.
- [ ] **Step 3: Check colours on target through Task 9** — a test pack `out/pets/test/` (pet `test`, every mood = 30 frames of solid `#ff0000`, made by `build.js --test-pack`) shown on the page; screenshot shows red, not blue (a BGR mix-up swaps them).
- [ ] **Step 4: Commit** — `feat(pet): decode JPEG frames into a buffer`

---

### Task 9: The `animal` page

**Files:**
- Create: `main/ui/ui_pet.h`, `main/ui/ui_pet.cpp`
- Create: `tools/pet_gen/upload.ps1` (`-Ip <ip> -Pet <id>`: uploads `out/pets/<id>/*` through the file server `/api/up`, then lists the folder with `/api/ls`)
- Modify: `main/ui/ui.h` (`kPageNames` + `"animal"`), `main/ui/ui.cpp` (home tile row 1 column 3, `open_page_async` case 5, `current_page`), `main/ui/icons.h` (paw icon, if the font has one; else an existing glyph), `main/CMakeLists.txt`, i18n files

**Interfaces:**
- Consumes: `pet::snapshot()/version()` (Task 6), `pet_pack::*` (Task 7), `decode_frame/alloc_frame/free_frame` (Task 8), `prefs::pet_id()`.
- Produces: `ui_pet::create_screen()`, `ui_pet::open_screen_from_event()`, `[[nodiscard]] bool ui_pet::is_active()` (same shape as `ui_agenda`).

Behaviour: layout on 1280×800 — character 640×640 at left (x 64, y 80), right column: clock (large), date, speech bubble (`message`, else i18n default line for the mood), smaller `reason` line. `SCREEN_LOADED` → allocate two 640×640 frame buffers, `pet_pack::request(pet_id, mood)`, start a 66 ms LVGL timer; timer: if `pet::version()` changed → request new mood and update texts; if `pet_pack::take()` → swap animation (release old); decode next frame into the back buffer, point the `lv_image` at it, invalidate. `SCREEN_UNLOADED` → stop timer, `pet_pack::cancel()`, release animation and frame buffers. No pack / no card → centred i18n message "Aucun animal sur la carte SD — copiez le dossier pets/ à la racine" (+ EN). Back button to home like the other pages. 40 default mood lines added to i18n (`kPetMood0`…`kPetMood39` in mood order), FR and EN.

- [ ] **Step 1: Failing host test** — `test_i18n` already checks both languages define every key: add the 40 mood keys and the page keys to `i18n.h` first, run → FAIL until FR/EN texts exist.
- [ ] **Step 2: Implement texts, page, tile, navigation. Step 3: host tests pass; build clean.**
- [ ] **Step 4: On target** — copy `out/pets/bloup/` to the card; tile opens the page; HA `select.visiophone_page` = `animal` opens it; changing `sensor.pet_mood` in HA Developer Tools → States switches animation within ~1 s and updates the bubble; card removed → message, no crash (Review Focus 4); leaving the page → PSRAM back to baseline.
- [ ] **Step 5: Commit** — `feat(pet): animal page`

---

### Task 10: Settings row "Animal"

**Files:**
- Modify: `main/ui/ui_settings.cpp` (dropdown fed by a scan task, same pattern as `s_ring_names` / `scan_ring_files_task`), i18n files

**Interfaces:**
- Consumes: `pet_pack::list`, `prefs::pet_id/set_pet_id`.
- Behaviour: options = `Entry::name` in `list()` order; selection stores `Entry::id`; empty `pet_id` = first entry; no entries → row disabled with "Aucun animal sur la carte" (+ EN). The page picks the new pet at its next load (next mood change or next open).

- [ ] **Step 1: Implement. Step 2: build. Step 3: on target with two packs on the card (`bloup` + a copy renamed `bloup2` with a different `name`): switching in Settings changes the page; reboot keeps the choice; no card → row disabled.**
- [ ] **Step 4: Commit** — `feat(pet): choose the animal in Settings`

---

### Task 11: Measurements on the tablet

**Files:**
- Modify: `docs/hardware-notes.md` (new "Pet page" section with the numbers)

- [ ] **Step 1:** Page open 10 min with mood changes every 30 s: record `CPU:` per core, PSRAM free min, load time per `.anim` (log at load end, `ESP_LOGI` once per load is fine), decode time per frame (average over 1 s, logged once per 10 s at `ESP_LOGD`… switched to `ESP_LOGI` only for this measurement, then back).
- [ ] **Step 2:** Wake word pipeline still runs on the pet page: its periodic score/mic-level log lines keep their cadence and no "late" / overflow warning appears (the spoken test is the user's, Task 15).
- [ ] **Step 3 (Review Focus 3):** ring from HA (the tablet's "Sonner" button) while a mood change is loading: call opens normally, `MJPEG` log line shows no drop compared to a ring from the home page; no SD read logged after the session starts.
- [ ] **Step 4:** If core use on the pet page exceeds 30 % or frames drop below 15 fps, stop and report to the user before going on.
- [ ] **Step 5: Commit** — `docs(pet): measurements on the tablet`

---

### Task 12: Generic HA example and template checker

**Files:**
- Create: `docs/pet-mood-example.yaml` (trigger-based template sensor with placeholder ids, commented, all 40 moods, priority order and 20 s hold as in the spec)
- Create: `test/ha_templates/check_pet_mood.py`, `test/ha_templates/pet_mood_cases.json`
- Modify: `README.md` (feature list + link), `docs/getting-started.md` (installing packs, setting the entity)

**Interfaces:**
- Produces: `python test/ha_templates/check_pet_mood.py <yaml> <cases.json>` renders the sensor's `state` and attributes with fake `states()`, `is_state()`, `state_attr()`, `now()`, `this` from each case and asserts the expected mood. Reused by Task 13 on the house file.

- [ ] **Step 1: Write `pet_mood_cases.json`** — at least: nothing → `content`; garage open 6 min → `shiver`; smoke + garage open → `panic`; December + nothing else → `santa`; rain + December → `umbrella`; current `this.state` = `panic` changed 5 s ago and now only `santa` true → stays `panic`; same 25 s later → `santa`.
- [ ] **Step 2: Run the checker on the example → FAIL until written. Step 3: write the example. Step 4: PASS.**
- [ ] **Step 5: Commit** — `docs(pet): Home Assistant mood sensor example`

---

### Task 13: This house's mood sensor (home-assistant-config)

**Files (repo `D:\HomeAssistant\home-assistant-config`, branch `feat/pet-mood` from `main`):**
- Modify: `templates.yaml` (new trigger-based block; the config has no `packages/`)
- Create: `doc/pet-mood-cases.json` (house cases)

- [ ] **Step 1:** List the real entity ids from HA (Developer Tools → States, or the HA MCP): garage door and gate covers, smoke detectors, pool, washing machine, hot water, upstairs temperature, lights from the existing automations, holiday mode, the tablet's own entities (missed calls, DND, firmware update, Wi-Fi strength, presence), weather and calendar entities set on the tablet, `sun.sun`. Write the list at the top of the block as a comment (in home-assistant-config only: this repo is public).
- [ ] **Step 2:** Write house cases (same shape as Task 12) for every one of the 40 moods; run `python D:/HomeAssistant/esp32-p4-video-intercom/test/ha_templates/check_pet_mood.py templates.yaml doc/pet-mood-cases.json` → FAIL.
- [ ] **Step 3:** Write the sensor. Run → PASS.
- [ ] **Step 4:** Commit on `feat/pet-mood` (`feat: pet mood sensor for the intercom`), push only when the user says so; the user pulls it into HA. Then live check: open the garage 6 min → tablet shivers; Developer Tools template preview for the rest.

---

### Task 14 (×9): One more character

Repeat for `toitou`, `piquou`, `bip`, `minou`, `glacon`, `flotti`, `picot`, `hulu`, `cumulo`, one task each, in that order unless the user picks another.

**Files:** Create `tools/pet_gen/src/pets/<id>.js` (+ shared accessories into `kit.js` when a second pet needs them).

- [ ] **Step 1:** `node --test` → `pets.test.js` covers the new module automatically; write the module until PASS.
- [ ] **Step 2:** Build, sizes ≤ 2 MB per file; self-review in the preview as in Task 2 Step 5.
- [ ] **Step 3:** Copy to the card, check 3 moods on the tablet.
- [ ] **Step 4: Commit** — `feat(pet): <Name>'s 40 moods`

---

### Task 15: User review and hand-over

- [ ] **Step 1:** Open the preview for the user (all 10 pets × 40 moods) and list what was measured in Task 11.
- [ ] **Step 2:** Ask the user to check on the tablet what the implementer could not: the wake word still triggers from the pet page (5 tries out of 5 at the usual distance), and the page looks right in the entrance light.
- [ ] **Step 3:** Apply the user's corrections (one commit per pet touched), rebuild, re-upload the changed packs.
