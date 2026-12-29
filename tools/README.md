# tools/

## provision_nvs.ps1

Writes the network configuration straight into the NVS partition over USB,
without going through the on-screen Settings page. Handy to provision several
boards, or a board whose screen is not reachable.

```powershell
.\tools\provision_nvs.ps1 -Ssid "my-wifi" -Pass "wifi-password" -HostAddr "192.168.1.10"
```

- `-Port COMx` to use another port than `COM7`.
- `-DryRun` builds the NVS image (`nvs.bin`, git-ignored) without flashing it.
- The board reboots on the new configuration once flashed.

> ⚠️ **The script replaces the whole NVS partition.** Every field you leave out
> falls back to the compiled defaults (`main/app_secrets.h` if present, empty
> otherwise), and the comfort preferences (volume, brightness, ringtone…) are
> reset. It also erases the **API encryption key** Home Assistant provisioned:
> HA then reports an invalid key until you delete the device from the ESPHome
> integration and adopt it again. To change a single value, the Settings page
> on the touch screen is the safer path.

The CSV holding your Wi-Fi password is generated in `%TEMP%` and deleted on
exit; it never lands in the repository.

The script assumes the default Windows install of the ESP-IDF VS Code
extension (`C:\esp\v6.0.1\esp-idf`, `C:\Espressif\tools`). Adjust the paths at
the top of the script for another layout.

## pet_gen/

Node generator for the virtual pet animation packs (`.anim` files, JPEG frames, 640×640 at 15 fps).

```
cd tools/pet_gen
npm install
node --test                          # unit tests
node build.js --out out              # all pets, all 40 moods
node build.js --out out --pet bloup --mood sad   # a single animation
node build.js --out out --test-pack  # solid red pack "test" for colour checks on the tablet
```

Copy the content of `out/pets/` to `/sdcard/pets/` on the microSD card (one folder per pet:
`pet.json` + one `<mood>.anim` per mood). `out/` is not committed.

`build.js` checks every selected pet first (all 40 moods present, no unknown mood, each loop
2–4 s, `bg` as `#rrggbb`) and stops with a message naming the pet and mood before writing
anything. It prints the size of each file and fails if one goes over 2 MiB (the tablet loads a
whole `.anim` into PSRAM).

### Characters

One module per character in `src/pets/<id>.js` (`export default { id, name: {fr, en}, bg, moods }`,
each mood `{ duration, frame(t) }` returning the inner SVG of a 640×640 frame). Shared drawing
helpers (eyes, mouths, particles, accessories, easing) live in `src/kit.js`; characters draw in
the 200-unit space of the mock-ups and `kit.mood()` scales it to 640 and makes the loop close.

### Preview

```
npx http-server tools/pet_gen      # from the repository root
```

Open `http://localhost:8080/preview/`: pick a pet, every mood plays at 15 fps on the pack
background, click one to enlarge it.

Without a browser, `node sheet.js --pet bloup` writes contact sheets to `out/sheets/bloup/`
(per mood: 5 frames spread over the loop and the last frame, which must flow into the first).
