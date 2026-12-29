# Server setup

The board talks to two services, expected on the **same host** (one "Host"
field in the settings):

| Service | Port | Used for |
|---|---|---|
| go2rtc | 1984 (HTTP API), 8555 (WebRTC) | MJPEG video, WebRTC audio in and out |
| Home Assistant | — (HA connects **to** the board on 6053) | Entities, doorbell, weather, calendar, logs |

A typical setup is Home Assistant OS with the **go2rtc add-on (AlexxIT)**.
No MQTT broker and no access token are needed: the board speaks the
**ESPHome native API**, so Home Assistant adopts it like any ESPHome device.

```
 door station ──RTSP──▶ go2rtc ──MJPEG (HTTP)──────────▶ ESP32-P4
   (camera +           │       ──WebRTC audio (G.711)──▶  (speaker)
    backchannel) ◀─────┘       ◀─WebRTC audio (G.711)───  (microphone)

 doorbell button ──▶ Home Assistant ──ESPHome API (TCP 6053, encrypted)──▶ ESP32-P4
                       button press, entities, logs ◀──▶ states, action calls
                       weather.get_forecasts / calendar.get_events run for the board
```

## go2rtc

Start from [`go2rtc.example.yaml`](../go2rtc.example.yaml). The comments explain
each flag; the essentials:

| Stream | Role | Must keep |
|---|---|---|
| `vto_mjpeg2` | Video | Output **exactly 800×1280** (`transpose=1` + `pad`); frame rate under the delivered throughput (~1 MB/s); wall-clock `setpts` |
| `vto_audio_only` | Street → speaker | `#audio=pcma` (G.711 A-law, the only codec the firmware negotiates) |
| `vto_audio_input_only` | Microphone → street | `#backchannel=1` on the source |

Plus:

- `preload: vto_mjpeg2` → first image in ~0.2 s instead of ~3 s.
- `webrtc: ice_servers: []` and an IPv4 LAN filter → SDP answer in milliseconds.
  Without it go2rtc ≥ 1.9.15 takes ~5 s to answer, the firmware gives up after
  4 s and you get video without sound.

Checks from a browser on the LAN:

- `http://<host>:1984/api/stream.mjpeg?src=vto_mjpeg2` must show a portrait
  800×1280 picture with black bars.
- During a call, `http://<host>:1984/api/streams?src=vto_audio_input_only`
  must show the door station producer with a `sendonly` track. Without
  `sendonly`, another client holds the door station's single talk channel
  (seen in practice: Home Assistant's ONVIF integration). Any other client of
  the door station should go through go2rtc with `#backchannel=0`.

### Video and audio out of sync?

If the sound runs ahead of the picture and the gap grows, go2rtc produces more
frames than Wi-Fi delivers: frames queue in its TCP send buffer and get older
and older. Compare `recv=` in the board's `MJPEG` log line with the `fps=` of
the stream. Lower the fps or raise `-q:v` (smaller JPEGs). Frame size depends
on the scene: ~70 KB in daylight, ~20 KB at night in IR.

## Home Assistant

### Adopt the device

1. Once the board is on Wi-Fi, it announces itself over mDNS
   (`_esphomelib._tcp`, name `visiophone`). **Settings → Devices & services**
   shows a discovered **ESPHome** device "Visiophone": click *Add*. (If
   discovery does not show up — mDNS blocked between VLANs, for instance — add
   the ESPHome integration by hand with the board's IP, port 6053.)
2. Home Assistant generates an encryption key and sends it to the board on
   that first contact; the board stores it in NVS and from then on only
   accepts encrypted connections with that key. Nothing to type.
3. Open the device → **Configure** and tick **"Allow the device to perform
   Home Assistant actions"**. Without it the weather and calendar pages stay
   empty: the board asks HA to run `weather.get_forecasts` and
   `calendar.get_events` on its behalf, and HA silently drops those calls
   unless the option is on (the board logs a timeout after 20 s).

> Older Home Assistant releases may connect in plaintext first and then send
> the key over that connection; the board accepts both. Plaintext is refused
> as soon as a key is set.

### Entities

About thirty entities, display names in the UI language (French by default,
English when selected). Entity IDs are derived from the device and entity names
when HA first sees an entity (e.g. `button.visiophone_sonner`); switching the
language later only renames them, the IDs stay. Check the device page for the
exact IDs. Among them:

- `button` **Sonner** — the doorbell: ringtone, street-side ding-dong, call log,
  missed-call snapshot after 30 s.
- `light` Écran (screen on/off + brightness), `switch` Ne pas déranger (DND),
- `select` Page affichée (`accueil`, `meteo`, `agenda`, `appels`, `configuration`
  — ids, identical in both languages),
- `select` Langue / Language (`Francais`, `English`) — persisted, applied at the
  next restart (press the reboot button),
- `number` ring / speaker volume, mic gain,
- `switch` Caméra sans sonnerie (open the camera without ringing),
  `switch` SD log, file server, stats overlay, beta updates, snapshot on
  each detection,
- `update` Firmware (Settings → Updates, image served by HA),
- `text` Entité portail / météo / agenda (the HA entity ids the board uses,
  see below),
- `button` reboot, OTA from SD card, acknowledge missed calls,
  presence snapshot, screenshot, screenshots of every page,
- `sensor` RSSI, uptime, CPU per core, PSRAM, internal SRAM, SD free space,
  missed calls; `text_sensor` IP, firmware version, OTA status,
- `binary_sensor` Appel en cours (in call), Présence devant l'écran (presence).

### Gate

Set **Entite portail** to a `cover.*` entity whose state HA reports reliably
(`open`, `closed`, `opening`, `closing`). The board then shows one gate
button on the home screen, in the weather screen's header and in the camera
band. The button follows the live state:

| Gate state | Button | Action |
|---|---|---|
| closed | Ouvrir le portail (green) | `cover.open_cover` |
| open | Fermer le portail (blue) | `cover.close_cover` |
| opening / closing | Arrêter (orange) | `cover.stop_cover` |
| unknown, unavailable, HA disconnected | Portail indisponible (grey) | none |

The board needs **Allow the device to perform Home Assistant actions** for
this, like for the weather. A refused command shows "Échec portail" for 3 s.

Each command sent from the tablet fires the HA event
`esphome.visiophone_gate`, with `action` (`open` / `close` / `stop`) and
`during_call` (`true` / `false`):

```yaml
automation:
  - alias: "Gate operated from the indoor screen"
    triggers:
      - trigger: event
        event_type: esphome.visiophone_gate
    actions:
      - action: notify.notify
        data:
          message: "Portail {{ trigger.event.data.action }} depuis la tablette"
```

### Doorbell automation

Press the **Sonner** button when your door station's button is pressed. The
trigger depends on your door station integration; for example:

```yaml
automation:
  - alias: "Doorbell → indoor screen"
    trigger:
      - platform: state
        entity_id: binary_sensor.door_station_button   # your doorbell entity
        to: "on"
    action:
      - action: button.press
        target:
          entity_id: button.visiophone_sonner           # check the real ID
```

### Screen off when nobody is around

The front camera publishes presence; the firmware does not decide anything by
itself. An automation turns the screen light off/on:

```yaml
automation:
  - alias: "Indoor screen follows presence"
    trigger:
      - platform: state
        entity_id: binary_sensor.visiophone_presence_devant_l_ecran  # check the real ID
        for: "00:02:00"
    action:
      - action: "light.turn_{{ 'on' if trigger.to_state.state == 'on' else 'off' }}"
        target:
          entity_id: light.visiophone_ecran
```

During a call presence is forced to "present", so the screen never goes dark
while someone rings.

**False detections.** Turn on **Cliche a chaque detection (SD)** / *Snapshot
on each detection (SD)*: at each absent → present change, the board writes a
320×180 grey thumbnail to `/sdcard/presence/<YYYYMMDD-HHMMSS>.pgm`, with a
white frame around the cells that moved. The PGM header comment holds the
numbers behind the decision (`changed`, `max_delta`, exposure). The 100 most
recent are kept. Read them through the file server or USB mode; any image
viewer opens PGM (GIMP, IrfanView, `magick x.pgm x.png`). Images never leave
the SD card.

### Entity ids: gate, weather, calendar

The board's device page in HA has three text fields, in its configuration
section: **Entite portail**, **Entite meteo**, **Entite agenda**. Type the full
entity id (`cover.my_gate`, `weather.forecast_home`, `calendar.home`). A
change applies at once, no reboot; the value is stored on the board.

- An id with the wrong domain or with capitals is refused by HA itself
  (each field carries a pattern), with an error message; nothing is stored.
- An empty gate field means "no gate": the button disappears.
- On a fresh board the fields start from the `APP_SECRET_HA_*_ENTITY` values
  of `main/app_secrets.h`, if any.

A wrong weather or calendar id shows up in the logs as `action failed:
Service call requested response data but did not match any entities`, and
the weather page stays on "Chargement".

### Weather and calendar

- Weather: any `weather.*` entity that supports `weather.get_forecasts`
  (daily).
- Calendar: any `calendar.*` entity (Google Calendar, CalDAV, local…).

Both are fetched as **HA actions with a response**, through the API
connection. The board sends a small Jinja *response template* with each call
so that HA returns only what the screen shows (7 days of forecast plus the
current conditions, or the list of events). Both templates are checked in CI
by [`test/ha_templates/check_templates.py`](../test/ha_templates/check_templates.py).

### Logs

Enable *Settings → ESPHome → (device) → Configure → "Subscribe to logs"* to
copy the board's logs into the Home Assistant log, or read them from any PC
with [aioesphomeapi](https://github.com/esphome/aioesphomeapi):

```bash
pip install aioesphomeapi
aioesphomeapi-logs <board-ip> --noise-psk <key from HA>
```

The key is the `noise_psk` of the ESPHome entry in Home Assistant's
`/config/.storage/core.config_entries` (diagnostics downloads redact it).
Treat it like a password.

### Voice assistant ("Alexa")

The tablet can act as an Assist satellite: while idle it listens for the wake
word **itself** (microWakeWord "Alexa"), then streams the microphone (16 kHz)
to Home Assistant, which transcribes and runs the command. The tablet only
shows the result. Nothing leaves the tablet before the wake word, and nothing
is listened to during a ring, a call, a camera view or an OTA.

Why on the tablet: HA's openWakeWord `alexa` missed the user's voice with the
TV on and fired on TV audio (2026-11-29); microWakeWord caught every "Alexa"
and stayed silent on 25 min of TV. Streaming only after the wake word also
removed the continuous Wi-Fi load.

1. Turn it on: *Configuration → Assistant vocal* on the tablet, or the switch
   **Voice assistant** on the device page (category configuration). Off by
   default. While audio is sent, a microphone icon shows next to the Wi-Fi and
   HA icons.
2. After the update HA shows an **Assist satellite** entity for the device.
   On its page pick the pipeline (language French).
3. Pipeline (*Settings → Voice assistants*):
   - **Wake word**: nothing to set up in HA; the pipeline starts at
     speech-to-text. To use another word, copy a microWakeWord v2 model and
     its manifest to the SD card as `/sdcard/wakeword/model.tflite` and
     `/sdcard/wakeword/model.json` (10 ms feature step) and reboot; the boot
     log says which model loaded (`ww: modèle de la carte SD : "…"` or
     `ww: modèle intégré : "…"`). openWakeWord in HA is only used if the
     tablet cannot load any model.
   - **Speech-to-text**: the Whisper app, model `auto`, language `fr`. Recent
     versions then use Fluid Speech Pro (local, free) instead of a small
     Whisper model, which used to invent French sentences from room noise.
     Measured 2026-12-28 on synthetic voices, 5 ordinary commands × 2 voices:
     10/10 in quiet and 7/10 with speech in the background (5 dB), against
     2/10 and 0/10 for Speech-to-Phrase. It writes unusual names its own way
     ("maison dodo" → "maison d'Odo"): add the variants you see on the tablet
     to the automation's Sentence trigger. Models come from `huggingface.co`:
     HA's DNS must resolve it.
   - The tablet asks HA for noise suppression level 2 and auto gain 31 dBFS
     on every run (`esphome_voice::kAudioSettings`). It helps against steady
     noise; TV dialogue still keeps the VAD open (seen: 9 s instead of 2 s),
     so turn the TV down to give a command.
   - Text-to-speech is optional: the tablet plays no sound, but with a TTS
     engine (Piper, French voice) it shows HA's answer text; without one it
     only shows "C'est fait". What HA understood stays on screen above the
     answer.
   - A command that switches the tablet's screen off dims it to 15 % and
     blanks it 5 s later, so the answer can be read. Touch, wake word or call
     cancel it.
4. Commands:
   - "ferme les volets à l'étage": built-in intent; "étage" must exist as a
     **floor** (or area) in HA, with the covers assigned to it.
   - "je vais me coucher": an automation with a **Sentence** trigger
     (`je vais me coucher`) whose action activates the scene.

Troubleshooting from the board logs (tags `ww` and `voice`), in the order of
a good run: `ww: "Alexa" prêt : seuil 0.70, fenêtre 5, …` (boot) →
`Home Assistant abonné` → (every 30 s) `écoute 30 s : meilleur score S,
N inférences, moy X us, max Y us, micro crête P dBFS moyen M dBFS` →
`ww: "Alexa" détecté (score S)` → `wake word local, démarrage d'un run` →
`pipeline accepté, envoi du micro` → `compris : "..."` → `réponse : "..."` →
`fin du run`. A best score that stays near 0 while you say the word means the
model does not hear you (mic gain, distance); a mean above 0.7 over the last
5 scores triggers (`probability_cutoff` in `main/models/alexa.json`, lowered
from the upstream 0.9: after background noise the "Alexa" scores stayed just
under 0.9 and the word was missed). The `micro crête` level tells a quiet
mic apart from a model that hears but does not recognise.

Missed words can be replayed offline: with an SD card in, the tablet keeps
the raw microphone around any window score ≥ 0.4, or any peak above
−21 dBFS (speech close to the tablet), 2 s before and 1 s after, and writes
it to `/sdcard/wakeword/cap_<n>_<score>[_niv].raw` (16 kHz s16le mono; `_niv`
= triggered by the level; log tag `ww_cap`). At most 30 per boot, 20 s apart;
`<n>` restarts at 00 on each boot and overwrites older files of the same
name. Feed a capture to pymicro-wakeword with the same model: a high score
there and a low one on the tablet points at the tablet's processing, a low
score in both at the sound itself.

While streaming to HA, the `audio 30 s : N trames envoyées, L perdues, …`
line shows about 940 frames for a full 30 s; lost frames mean the socket was
not writable (weak Wi-Fi). HA side, *Settings → Voice assistants → pipeline →
⋮ → Debug* lists each run with its audio. Only when no local model loaded
(`wake word local indisponible : wake word de Home Assistant`), an
`erreur HA wake-provider-missing` means the pipeline has no wake word engine
either: the tablet stops retrying until the switch is toggled or HA
reconnects. Each codec switch logs
`codec 16000 Hz en N us`; the switch back to 8000 Hz happens on the ring path
and must stay under 50 ms.

### Firmware updates

Nothing to set up: the "Firmware" update entity offers the latest GitHub
release of the project and installs it from GitHub (the board needs Internet
access to `api.github.com` and `github.com`). See
[maintenance.md](maintenance.md#from-github-releases-update-entity).

