# Native desktop port

On Linux x86-64, unpack the archive and run ./alaska inside the extracted
directory. It uses SDL3, SDL3_image, SDL3_ttf, libsndfile and Adwaita Sans.
Set MNCS_FONT to a TrueType font path to use another installed font.

Press Enter, Space or click Start hunt. F toggles fullscreen. Aim with the pointer, WASD or the arrow keys. Click or press Space to fire.
R or right-click reloads. Escape pauses and resumes. Use Main menu and then
Escape to quit. Classic currently exercises Copper River, four species,
eight hits, five shells per magazine, two reloads and a 60-second timer.

On the title, settings, mode selection, briefing, target selection, pause
and results screens, Tab or Down moves the white underline
forward. Up moves it back. Press Enter or Space to activate a button,
or use Left and Right to adjust a selected slider.

Press I or click Credits & legal on the title screen for the game credits,
the fictional rules notice and the date of the source review. The game
folder includes regulatory-sources.md with the original agency links.
Press Escape or click Back to title to return.

Press L or click Controller on the title screen to open the Controller Lab.
Move over the landscape to aim. The readout shows each axis from 0 to
65535 and the time since the last action in milliseconds. C recenters
the simulated aim. Space, R and P simulate trigger, reload and pause.
Escape returns to the title. The simulator leaves scores and ammunition
unchanged. It does not connect to physical controllers.

Press C on the title screen or a campaign briefing to open Alaska Flyways.
Use the arrows to explore all twelve areas and Enter to open a mission,
or click its card. Locked areas can be inspected. Clear the preceding
mission to play them. Cleared areas show your best grade and can be
replayed. B opens this map from campaign results.

The game remembers your choices separately for each editable mode until
you quit. Use Backspace or Reset defaults in a briefing to reset only
that mode. Campaign and Daily Challenge follow their own rules.

Press M or choose the modes button. Click a card or use 1–9 in reading
order. The briefing lets you cycle available settings by clicking each
column. Enter starts the round.

In Custom Hunt, click Edit targets to choose one or more eligible species.
Click a bird to toggle it. The number keys 1 through 9, then 0 and minus,
follow the rows from left to right. Select all includes every eligible
species. Defaults selects the first four or all if fewer are available.
Enter or Escape returns to the briefing. Changing areas resets the pool.
Unselected birds can appear as lookalikes. Protected birds are never targets.

Custom Hunt adds a second row. Aim assist accepts shots within 30 pixels
of an eligible bird's center as well as its normal hit area. Identification
marks the bird under the sight or the closest visible candidate and shows
its species and target status. Trajectory extends the horizontal sight
lines. Protected birds enables Spectacled Eider lookalikes in eligible
areas. All four switches start off. Bird speed cycles through 1×, 1.25×,
1.5× and 0.75×. Reloads cycles through three, five, unlimited, zero, one
and two. Use the minus and plus buttons beside Begin hunt to set a flock
cap from 1 to 30 and difficulty from 1 to 5. Difficulty changes how often
birds arrive. Bird speed stays at the selected multiplier. The cap limits
the total number of birds present across all waves. Immediate retries keep the choices. Selecting a new Custom Hunt
resets them.

Guided missions record completed areas under the SDL preferences directory
for MNCS/Alaska Duck Hunt. Scripted replays never touch this profile.

The results screen shows the score, shot and identification accuracy, elapsed
seconds, misses, non-target and protected hits, plus any unmet objectives.
B reopens setup with your choices outside Daily Challenge. N prepares a new
Classic round. After clearing a campaign mission, use R to retry it while
Next mission is available or Enter to advance. Escape returns to the title.

Press P or click Records on the title screen for lifetime totals, best
accuracy and high scores for all nine modes. A valid hit logs the species
immediately. Completed hunts update totals once at results. Leaving from
pause keeps the species log without adding an unfinished hunt. The
224-byte checkpoint accepts both eight-byte and 128-byte saves.

Press C from Records to see Campaign results by habitat. Each location
keeps the highest grade, breaking ties by score. Failed attempts can earn
a grade. Only meeting the mission goals unlocks the next habitat.
Use the updated SDL3 provider with extended checkpoint support.

Daily Challenge follows the UTC date on the title, mode selection and
briefing screens. An active hunt, pauses, results and immediate retries
keep the original date. Return to its briefing to see
the latest completed attempt for that date. Each date has its own file
beside the profile, with a YYYYMMDD suffix. Records keeps the all-time
best even when a later attempt scores less.

Press G on the title screen for the field guide. Use the left and right
arrow keys or the Previous and Next buttons to browse all 16 species.
Escape returns to the title. Regulatory source notes travel with the game.

Bird calls, wingbeats, takeoffs, landings and dog cues follow their
source across stereo channels. Distance and cover affect level and
filtering. Up to five wing sounds can overlap. Effects have separate limits, so a
bark cannot cut off a takeoff. Music and background loops retain their
mixer settings. Music fades in over 700 ms and out over 600 ms.
Ambience fades in over 900 ms and out over 650 ms when changing
locations, or 180 ms when leaving a hunt. Pausing holds music, ambience
and effects at their playback positions. Resuming continues those queues.
Returning to the title from pause discards the suspended hunt audio.

Press S on the title screen to open Audio & Motion. Aim sensitivity adjusts
WASD and arrow keys from 180 to 540 pixels per second. The default of 50
moves at 360 pixels per second. Pointer aiming stays absolute.
Reticle size scales the sight from 60% to 140%. Turn on Contrast for a
yellow sight with a dark outline against bright skies. Both options are
visual only and leave the shot position and hit area unchanged.
Click a volume bar
to set it in two-percentage-point steps or click Mute to retain its value
while silencing the channel. M toggles master mute outside the title screen, including while paused. Reduced
ambience scales that channel to 45%. Reduced motion hides the title bird
and stops weather drift, husky stride animation, foreground sway and
feather bursts. Shots briefly shake the world while the sight stays fixed.
Turn off Screen shake or enable Reduced motion or Reduced flashing to
keep the view steady. Escape returns to the title.
These preferences share the campaign checkpoint. Existing campaign-only
checkpoints use the original mixer defaults.

All nine presets and twelve locations are available in this checkpoint.
The native route has no Node, TypeScript, Phaser, browser or WebAssembly
dependency. All modes use mapped husky patrols and the regional foreground
art. In guided hunts, watch for scent or water signals before firing.
Two expanding rings mark a disturbance in the water. With reduced motion
enabled, the rings hold still for the same two-second signal.
Birds have individual plumage, size, speed and wing timing.
Surface birds use feet, belly, branch, waterline or concealed anchors.
Aim at the body. Hitbox dimensions change with posture and scale.
In Campaign the dog signals before birds react, prepare and lift off. Birds cannot be
hit during the first 220 ms of takeoff or while screened by dense cover.
A notice shows the hit species and points, penalties, empty shells or
reload status for 700 ms of active play. Penalties display the configured
amount even when the score reaches zero. Upright cranes earn double base
points. Resting birds earn 80 percent and banking birds earn 110 percent.
Scores reflect scale, speed, posture and combo. A struck bird falls after
180 ms and cannot score again.

Free hunts start with two flocks on mapped water, shore, ground or perch
regions. Watch the husky approach the nearest bird. Its flockmates
react with individual delays, and undisturbed birds eventually take off
on their own. Later arrivals fill open slots up to the preset
limit. Campaign allows four, Endless allows eighteen, and Custom Hunt
defaults to twelve with a maximum of thirty.
Birds can descend to their original surface, settle, and depart again.
Some make a circling return before their final departure.

Free hunts sample full habitat polygons and follow the bends of shore
and perch paths. Birds are sized by the depth of their starting point.
Flocks try alternate positions to avoid crowding. Movement and landing
stay on the selected region. Campaign birds start on the mapped surface
nearest their cover cue. Pairs need at least 17 pixels of separation.
Some controls, voice fades, contact shadows and distant scenery
remain incomplete.
The browser references are commit 1300973 and the newer artwork and
motion revision c6ff4d7. Native flight uses the revised species rhythms
and packed frame offsets. Birds bank, glide and pitch around their logical
position. Reduced motion holds a static pose without pitch. Weather-driven
foliage, feather tint and additional animation cues still differ from that revision.

The game module in mncs/desktop/app.mncs imports hunt and engine modules.
The C11 compiler emits the native application code. The SDL3 platform
provider currently includes a handwritten C bridge in mncs-platform.
This is an open runtime dependency, not an all-MNCS implementation yet.

With sibling mncs-platform, mncs-engine and mncs-stdlib checkouts, install
development headers for the above libraries and use the release MNCS CLI.
If the platform checkout is on a different branch, set SURFACE to the
providers/sdl3 directory of the platform main worktree.

```sh
make native MNCS=mncs-gen10
make native-check
make play
make native-package
```

Override SDK to point to a prefix containing include/SDL3 and the other
headers. Replay rows contain delta in milliseconds, logical x and y, mouse
button and SDL scancode. Optional held-key and pointer-moved fields let
keyboard replays leave an idle pointer in place. The expected trace gives the frame, screen, score,
shells, hits, elapsed time, first bird x and y, reloads and live arena bytes.


The settings replay reports master and music percentages, music mute,
reduced ambience, reduced motion, completed areas, encoded menu gain and
retained bytes. The restore replay runs in a new process using the same
fresh scratch directory and compares the rendered images byte for byte.

The tidal replay uses the profile from the clear and unlocked replays.
It enters Cook Inlet, waits for the husky to signal at 1,870 ms and
captures the shallow channel 200 ms later. The trace checks the encounter
position and clock. The tidal_wake test checks ring movement, fading,
reduced motion and expiry.
