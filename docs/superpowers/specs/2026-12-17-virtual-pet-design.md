# Virtual pet page — design

Date: 2026-12-17. Branch: `feat/virtual-pet` (from `feat/on-device-wake-word`).
Status: awaiting approval.

## Intent

A new page on the tablet where a small animated character lives and reacts to
what happens in the house: it sleeps at night, shivers when the garage is left
open, panics on smoke, wears a Christmas hat in December. It is there to make
people smile when they open the page; the intercom sits in the entrance where
the whole family passes.

The character is chosen in Settings among 10. Each character has its own 40
animations, one per mood, and each one is its own choreography: the hedgehog
that is cold curls into a ball, the house character rattles its shutters, the
ghost turns see-through. Everything is passive: you watch it, you do not touch
it.

All the intelligence lives in Home Assistant: HA decides the mood, the tablet
only plays it.

## Goals

- New page `animal` (added to `ui::kPageNames`), reachable from a new home
  tile (row 1, column 3 is free) and from HA's page selector.
- The page shows the clock and date next to the character, and a short mood
  line (speech bubble + reason, e.g. "J'ai froid… / garage ouvert").
- 10 characters × 40 moods = 400 animations, each a distinct choreography
  written for that character, stored on the microSD card, played at 15 fps,
  looping.
- Character chosen on the on-screen Settings page (list built from what is on
  the SD card), stored in NVS, applied without reboot.
- The mood comes from **one HA entity**; the tablet does no mood computation.
- This house's mood sensor is written and tested in the home-assistant-config
  repo (own branch), covering all 40 moods with the real entities. A generic,
  documented example ships in this repo for other users.
- A generator in `tools/` produces all 400 animations from code, plus an HTML
  preview page to review them on a PC before copying to the SD card.

## Non-goals (for now)

- Any touch interaction (feeding, petting, games).
- Making the pet the default / idle screen, auto-return to it, or booting on
  it. It is a page you open on purpose (or that a HA automation opens).
- Changing the call flow. A ring opens the camera as today and the tablet
  returns to the home page afterwards, so the `excited` mood (ringing) is
  never actually seen on screen. Its animation is still produced, so a HA
  sensor can use it if the flow changes one day.
- Merging the pet into the weather page (maybe later).
- House and pool temperatures on the pet page: only clock and date.
- Choosing the character from HA (a `select` entity): Settings page only.
- Sound.

## Anti-goals

- Any CPU or memory cost that hurts calls, video, Wi-Fi or the wake word. The
  pet never runs during a call session, nor when its page is not shown.
- Streaming frames from the SD card continuously (SDMMC shares its controller
  with Wi-Fi: `CLAUDE.md` §2, no SD I/O on a hot path).
- A page that shows nothing or garbage when the SD card has no pet files: it
  must say so clearly.
- Mood rules in the firmware, or this house's entity ids hard-coded anywhere
  in this repo (the repo is public).

## Constraints (from the project)

- UI is landscape 1280×800 (panel 800×1280, rotated). Home grid is 4×2 tiles
  of 292×300; row 1 column 3 is free.
- ThorVG/Lottie is too expensive at this size: the 180 px weather icon cost
  45 % of a core at 30 fps and cost grows with the square of the size
  (`lottie_frames.h`, `ui_weather_v3.cpp`).
- The hardware JPEG decoder exists and is created at boot
  (`video_mjpeg::init()`); buffers aligned on 16 px, `rgb_order = BGR`. It is
  used by the live video and by `render_still()`.
- Big buffers in PSRAM, 64-byte aligned. Scaling / colour conversion through
  PPA only, never CPU loops, never `PPA_TRANS_MODE_BLOCKING`.
- HA states reach the board through `esphome_api::watch_ha_state(slot, id)`
  (slot-based, used by `gate.cpp`). Entity ids the tablet uses are editable
  text fields on the HA device page (gate-control design, 2026-11-22).
- `camera_session` returns to the home screen on call open and close
  (`camera_session.cpp`): left as is.

## Approaches considered

1. **Lottie rendered live by ThorVG** — rejected: CPU cost at ~640 px is ~11×
   the 180 px icon that already took 45 % of a core.
2. **Lottie rendered small (~240 px), cached, upscaled ×2.5 by PPA** — fits in
   ~5 MB of PSRAM. Rejected by the user: upscaling blur and the first-loop
   ThorVG cost remain a risk.
3. **Pre-rendered JPEG frames played by the hardware JPEG decoder** — chosen.
   No ThorVG at all, sharp at full size, negligible decode cost. Costs SD
   space (~0.5–1 GB total) and a one-shot ~1–2 MB read per mood change.
4. LVGL shapes drawn in C++ — rejected: 400 animations hard-coded in the
   firmware, a reflash for each tweak, nothing on the SD card.

For the moods: shared choreographies on a common rig (40 scripts reused by
the 10 characters) were proposed and rejected: the user wants each character
to play each mood its own way.

## Design

### Animation pack format (SD card)

```
/sdcard/pets/<pet_id>/pet.json        name (FR/EN), version, frame size, bg colour
/sdcard/pets/<pet_id>/<mood_id>.anim  one file per mood
```

`.anim` = small header (magic, version, width, height, fps, frame count, offset
table) followed by the JPEG frames concatenated. One file per animation keeps
the FAT directory small (400 files instead of ~20 000) and lets the firmware
load an animation in one sequential read.

- Frame size **640×640** (16 px aligned), 15 fps, loops of 2–4 s (30–60 frames).
- JPEG has no alpha: frames are rendered on the page's solid background colour,
  stored in `pet.json`. The page uses exactly that colour.
- A missing mood file falls back to `content`, then to a "no animation" text.

### The 40 moods

Ids are stable: file names on the SD card and values of the HA sensor. The
"trigger" column is what this house's HA sensor uses; other households map
their own.

House: `shiver` garage/gate open > 5 min, `sick` light left on too long,
`panic` smoke, `tired` smoke detector battery low, `impatient` washing machine
done and not emptied, `dance` washing machine spinning, `soaked` hot-water use
anomaly, `sweaty` upstairs temperature rising, `snack` kitchen light at night,
`out_of_breath` many staircase trips, `popcorn` TV scene on, `homesick`
holiday mode.
Pool: `swimsuit` water > 26 °C, `penguin` frost protection on, `nauseous`
pH/Redox out of range, `worried` pump error / pool box offline.
Street: `curious` person seen by the street camera.
Tablet (entities the tablet already publishes to HA): `excited` ringing,
`sad` missed call not yet viewed, `shush` do-not-disturb, `building` update in
progress, `lost` Wi-Fi weak.
Weather (HA weather entity): `umbrella` rain, `beanie` frost, `sunglasses`
sunny > 25 °C, `windswept` strong wind, `hiding` thunderstorm, `sunset`
around sunset (`sun.sun`).
Time & calendar: `asleep` night or nobody for long, `yawn` morning wake-up,
`coffee` weekday morning, `santa` December, `pumpkin` Halloween, `party`
birthday (calendar event), `new_year` 31 Dec / 1 Jan, `prankster` 1 April,
`lazy` Sunday afternoon.
Presence (tablet presence entity): `hello` someone arrives in front, `bored`
nobody seen all day, `content` nothing to report (default).

### Mood source: one HA entity

- The tablet watches **one** HA entity (default `sensor.pet_mood`), editable
  on the HA device page like the gate entity.
- State = a mood id. Attributes, both optional: `message` (bubble text, e.g.
  "J'ai froid…") and `reason` (e.g. "garage ouvert"). Missing → the tablet
  shows a default line for the mood from i18n (FR/EN).
- Unknown id, `unknown`/`unavailable`, or no entity configured → `content`.
- HA link lost → the last mood stays (the tablet does not invent one).
- Priority between moods, minimum display time (no flicker) and every
  threshold live in the HA template, not in the firmware.

### This house's sensor (home-assistant-config repo)

- A template sensor `sensor.pet_mood` in its own branch of
  home-assistant-config, using the real entities (covers, lights, Klereo,
  washing machine, smoke detectors, ECS, the tablet's own entities, weather,
  calendar, `sun.sun`).
- Priority order: alarms (`panic`, `worried`, `lost`) > tablet events
  (`excited`, `sad`, `shush`, `building`) > house and pool > street >
  presence (`hello`, `asleep`, `bored`) > weather > time & calendar >
  `content`. A mood stays at least ~20 s before a lower one replaces it.
- Tested on the live HA by forcing each trigger (or the template's inputs)
  and checking the tablet follows.
- This repo ships the same structure as a generic, commented example in the
  docs, with placeholder entity ids.

### Playback on the tablet

- Pet page open → load `<pet>/<mood>.anim` into a PSRAM buffer in one read
  (outside any session), then decode frame by frame with the hardware JPEG
  engine into a 640×640 RGB565 buffer shown by an LVGL image (double buffer),
  at 15 fps from a timer. Mood change → load the next file, then swap.
- Nothing runs when the page is not shown. A ring leaves the page through the
  existing camera flow before the call uses the JPEG engine and the SD
  controller.
- Memory budget: one animation file (≤ 2 MB) + two 640×640 frame buffers
  (~1.6 MB), all PSRAM, freed when leaving the page.

### Generator (`tools/pet_gen/`)

- Each character is described in code as parametric flat-vector shapes, from
  the mock-ups reviewed on 2026-12-17: Bloup (blob), Toitou (the house),
  Piquou (hedgehog), Bip (robot), Minou (cat), Glaçon (penguin), Flotti
  (ghost), Picot (cactus), Hulu (owl), Cumulo (cloud).
- Each of the 400 (character, mood) pairs has its own choreography: a function
  of time `t` giving pose, face, accessories and effects for that character.
  Shared helpers (eyes, mouths, particles, easing) are fine; shared
  choreographies are not the goal.
- Deterministic pipeline: SVG per frame → raster 640×640 → JPEG (quality tuned
  for flat art) → `.anim` + `pet.json`. Output tree mirrors `/sdcard/pets/`.
- An HTML preview page plays all 400 animations from the same definitions, for
  review before copying to the card.

### Settings

- New Settings row "Animal": list of folders found under `/sdcard/pets/`
  (display name from `pet.json`), default = first found. Stored in NVS via
  `prefs`. Change applies on the next animation load.
- No SD card / no pets: the pet page shows a message saying how to install the
  packs; the Settings row is disabled.

### Delivery order (builder's call, recorded here)

1. Pipeline end to end with **one** character complete (40 moods): generator,
   `.anim` format, firmware page, Settings row, HA sensor. Measured on the
   tablet (CPU, PSRAM, SD read time, no effect on the wake word).
2. The 9 other characters, one at a time, each reviewed in the HTML preview
   before going on the card.

## Left to the builder

- Exact `.anim` header layout, JPEG quality, frame counts per mood.
- How the JPEG decode targets a 640×640 buffer for an LVGL image (a function
  next to `video_mjpeg::render_still`, or a small module of its own).
- Rasteriser and language for the generator (e.g. resvg or a headless
  browser; Python or Node, whichever fits `tools/` best).
- Page layout details (character left, clock/date and bubble right as the
  starting point), colours from `ui::theme`.
- Default i18n lines for the 40 moods.
- Exact thresholds in the HA template (wind speed, "nobody for long", etc.).
- Which character goes first in step 1.
