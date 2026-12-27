# MNCS browser build

The live hunt uses MNCS compiled to WebAssembly. The game loads the
checked-in module and generated TypeScript declarations synchronously.
Both travel in the Vite JavaScript chunk and the offline precache.
There is no second TypeScript rules implementation selected at runtime.

## Play and test

Use Node 22, run `npm ci`, then `npm run dev`. Open the local URL Vite prints.
Use `npm run check` and `npm run test:e2e` with Playwright Chromium installed.
The latter checks development-only bird fixtures in addition to normal play.

## Recompile the game logic

Use the mncs-language executable that provides the compile and test commands.
The family validator with the same executable name is a different tool.
The sibling source revisions used for this port are mncs-engine 4fa63c9
and mncs-stdlib 177e138. Override their directories with MNCS_ENGINE and
MNCS_STDLIB when the repositories are elsewhere.

```sh
export MNCS_LANGUAGE="$(realpath ../mncs-language/target/release/mncs)"
npm run compile:mncs
"$MNCS_LANGUAGE" test mncs/tests.mncs --library mncs \
  --library ../mncs-engine/language/mncs --library ../mncs-stdlib/library \
  --library ../mncs-test/native --format text
npm run check
```

To verify the libraries with the same executable, run these from the game
directory. Pinning MNCS_BIN prevents pytest from selecting an older debug
executable from a sibling checkout.

```sh
(cd ../mncs-engine && "$MNCS_LANGUAGE" test tests/motion.mncs \
  --library language/mncs --library ../mncs-test/native --format text)
(cd ../mncs-stdlib && MNCS_BIN="$MNCS_LANGUAGE" python -m pytest -q)
```

The compile script stages only the imported source files in a temporary
module tree, validates the WebAssembly bytes and digest, and derives the
browser signatures from the compiler contracts. The generated source
hashes cover both the game and its library inputs. After rebuilding,
review the generated diff together with the MNCS source changes.

## Ownership

- `hunt.core` handles seeded generation primitives, launch, flight,
  formation offsets, heading, altitude correction and score multipliers.
- `hunt.flock` plans leaders and members, including the order of random draws,
  formation spacing, visual variation and biological variants. It proposes
  landing slots on alternating flanks and tests projected clearance. The browser
  keeps the full counter for named forks and passes the low word to MNCS.
- `hunt.setup` applies difficulty, weather and mode settings to authored
  content and checks custom hunt ranges.
- `hunt.dog` determines patrol poses, pace, turns and arrival at a scent.
  The scene adapter maps those results to the habitat and sprite atlas.
- `hunt.selection` totals and scans weights in order. The adapter passes
  at most 256 binary64 values per view and carries the running sum or
  remainder across chunks. Reordering additions can change a seeded replay.
- `hunt.birds` owns state transitions, placement, flush eligibility, targeting,
  spawn cadence, movement and behavior deadlines. A motion step returns
  position, velocity and a cue for landing, falling or changing animation.
  The scene supplies anchor geometry and applies the returned pose.
  Exposure and foreground screening gate guided shots. The game compares
  direct and assisted hits by depth, keeping the first bird on ties.
  State and event order are part of the browser ABI. The fixture from
  7a0b0d6 exercises both reveal policies for every state and event pair.
- `hunt.rules` evaluates round requirements, campaign grades and unlocks, weapon
  actions, shot percentages and the husky's flush motion.
- `hunt.cover` determines encounter timing, readiness, visibility, group size,
  site weights, retries and release times. The dog sees the phase before its
  movement. The HUD sees the updated phase. Each released bird consumes one
  draw, including the first bird whose release delay is always zero.
- `hunt.session` resolves a shot into a new round, the outcome, the award
  or penalty and any reason to end the hunt. It also handles reloads and
  computes final statistics and bonuses. The browser supplies observed
  contacts, authored roles and mode settings and renders the returned notices.
  The adapter copies values through compiled accessors
  before resetting the WebAssembly arena. Never retain a record address
  across calls or reset the arena while another record is being read.
- The browser supplies binary64 sine and cosine. The compiler retains
  runtime guards for finite arithmetic. The adapter handles the dog
  system's uninitialized timestamp before calling MNCS.
- Phaser draws the game and dispatches input, animation and audio.
  TypeScript coordinates entity lifetimes and scene updates, projects
  authored habitat geometry, supplies browser input and stores saves.
  Species data, atlas definitions and mode presets stay in the content layer.

## Offline regression

Run the production test after building. It waits for an activated service worker,
disconnects the browser context, reloads through the service worker and starts
Classic Hunt. The test verifies both a shot and a reload with the network disabled.

```sh
PLAYWRIGHT_PRODUCTION=1 npm run test:e2e -- --grep "installed PWA"
```

The Workbox glob includes public files. Do not add the same files as extra
manifest entries with a second revision. Only fingerprinted JavaScript and
CSS chunks can skip the content revision. An empty precache can otherwise
leave the online game working while offline navigation fails.

## Replay and verification

The comparison baseline is Alaska-Duck-Hunt commit 7a0b0d6. The test suite
checks 2,048 flock sequences, 1,080 round configurations, 2,048 weighted
choices and the following draw, and 1,024 shot transitions. It also checks
every bird transition, placement outcome and campaign completion mask.
A change to persisted location order or bird tag order requires checking the
affected fixtures and save compatibility. The round stress test alternates
125,000 shots with unlimited reloads to catch WebAssembly arena leaks.

With the original commit available locally, run the following extra check.

```sh
node --import tsx scripts/replay-mncs.js
```

This reads the original update methods from Git. Both versions receive
identical flight plans, contact anchors and simulated scene events. It
compares 47,104 bird frames across all 23 states, then 65,536 campaign
updates across 128 seeds. It checks event order, release times, wave
scheduling and the next random draw. The scene doubles do not render
sprites or perform real habitat projection. Playwright covers those paths.

Use two Playwright workers on hosts with software rendering. A busy browser
can spend several seconds rendering the opening frames before the first
search cue. Keep the build separate from the browser run.
