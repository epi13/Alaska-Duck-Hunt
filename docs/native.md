# Native desktop port

On Linux x86-64, unpack the archive and run ./alaska inside the extracted
directory. It uses SDL3, SDL3_image, SDL3_ttf, libsndfile and Adwaita Sans.
Set MNCS_FONT to a TrueType font path to use another installed font.

Press Enter or click Start hunt. Aim with the pointer and click to shoot.
R or right-click reloads. Escape pauses and resumes. Use Main menu and then
Escape to quit. Classic currently exercises Copper River, four species,
eight hits, five shells per magazine, two reloads and a 60-second timer.

Press M or choose the modes button. Click a card or use 1–9 in reading
order. The briefing lets you cycle available settings by clicking each
column. Enter starts the round. Daily uses the UTC date at startup.
Guided missions record completed areas under the SDL preferences directory
for MNCS/Alaska Duck Hunt. Scripted replays never touch this profile.

All nine presets and twelve locations are available in this checkpoint.
The native route has no Node, TypeScript, Phaser, browser or WebAssembly
dependency. All modes use mapped husky patrols and the regional foreground
art. In guided hunts, watch for scent or water signals before firing.
Full bird behavior, profile history, control settings and the audio mix
still need migration. Bird emergence uses a timed depth change. Exact
per-bird occlusion, contact shadows and distant scenery remain incomplete.
The web branch mncs-port is the behavior reference.

The game module in mncs/desktop/app.mncs imports hunt and engine modules.
The C11 compiler emits the native application code. The SDL3 platform
provider currently includes a handwritten C bridge in mncs-platform.
This is an open runtime dependency, not an all-MNCS implementation yet.

With sibling mncs-platform, mncs-engine and mncs-stdlib checkouts, install
development headers for the above libraries and use the release MNCS CLI.

```sh
make native MNCS=mncs-gen10
make native-check
make play
make native-package
```

Override SDK to point to a prefix containing include/SDL3 and the other
headers. Replay rows contain delta in milliseconds, logical x and y, mouse
button and SDL scancode. The expected trace gives the frame, screen, score,
shells, hits, elapsed time, first bird x and y, reloads and live arena bytes.
