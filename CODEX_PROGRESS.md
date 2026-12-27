# Codex Progress

Last updated: 2026-12-26

## MNCS gameplay port (2026-12-26)

- Started at 7a0b0d6. The browser now instantiates the compiled MNCS module synchronously from the offline bundle. Phaser retains the supplied art, effects and input surface.
- Moved seed mixing, bird transitions, nine flight profiles, takeoff, altitude steering, hit testing, dog flush timing, weapon decisions, scoring, mission thresholds and ratings into the live path. The game uses the motion and picking modules from mncs-engine e08fd8a and the Mulberry32 transform from mncs-stdlib 177e138.
- Checked all 690 state/event/reveal combinations against the original implementation. A separate comparison against 7a0b0d6 matched 69,120 flight, launch and cruise outputs across both directions and five launch styles.
- The initial production browser run passed 51 checks with six development-only skips. The evolving development run reloaded pages during testing, so use a stable build for browser evidence.

## Regional wind, light and landscape motion (2026-12-14)

- Gave each area rolling, seeded wind and material-specific vegetation poses. The near reeds yield from their roots, stiff twigs move less, and disturbance ripples through nearby cover without moving a rock or encounter anchor.
- Added shore-confined foam, current and pond glints, with diffuse mist and reflected light in the painted sky's colors. Near scenery has a little more look-lag than distant haze; terrain, input and the bird interaction plane remain fixed.
- Kept reduced-motion scenery static. Added deterministic wind, material, and pose checks plus a desktop pause/foreground and portrait release browser regression.

## Layered regional artwork (2026-12-14)

- Reframed all twelve painted plates with measured horizon and bank rows. Brought the northern wetlands down from an aerial view, traced their water and added shallow pools beneath the existing Arctic and Yukon–Kuskokwim encounters.
- Grounded plants, rocks and husky shadows, replaced rectangular water swatches with local glints, and framed the field with a separate close plane. Reduced motion leaves that plane still. The original plates and sprite sources remain intact.
- Added projection, habitat and depth checks in `src/data/landscapes.test.ts`. See [Scene-map prop placement](docs/scene-props.md) for authoring.
- Checked all twelve seasonal rosters and added optional regional references in the campaign briefings. Greater Scaup are featured in the Yukon–Kuskokwim Delta and incidental on the Arctic coast; Copper River Delta geese are there to observe. The campaign browser checks open each field note and verify a complete release phase.

## Seasonal campaign cover (2026-12-14)

- Set twelve distinct seasonal rosters, authored cover pockets, terrain effects, and mission clocks. Keep marine breakers, estuary tide, river current, tundra pond ripples, and dry or snowy wind in their respective settings.
- Replaced exposed opening rows with singles and staggered pairs, a four-bird cap, and short search, cue and flight phases. The husky follows the mapped ground path; on marine encounters it stays on the bank. Hidden birds only become candidates once they clear cover.
- Kept the same inputs, aiming logic, scoring and non-campaign pacing. Corrected the winter Willow Ptarmigan's feather palette without changing poses or summer art. Briefings explain the fictional season and the field cue. Documented the ecology sources in [Campaign: seasonal cover and wildlife](docs/campaign-seasonal-cover.md).
- Added pure validation of each area's cover and species in desktop, ultrawide and phone crops, plus browser checks for initial concealment, phased release, readable cues and resizing/pause behavior.

## Title foreground and flight cleanup (2026-12-14)

- Separated each title duck's full connected silhouette into a dedicated padded flight strip, recovering the pintail's clipped wing tip while removing the detached pieces from neighboring atlas rows. In-game atlases and field-guide previews are unchanged.
- Placed the husky on the Copper River trail in artwork coordinates. Its two planted poses stay behind the same original reed stalks, with a small contact shadow and lower contrast. The landscape, artwork-aligned dog, and reeds resize as one composition.
- Added browser checks for all twelve title cells, the loop boundary, static reduced-motion rendering, and actual foreground overlap with both dog poses across five crops.

## Flight and scene polish (2026-12-14)

- Reviewed the 16 species sheets in both biological variants. Fixed authored directions, including winter ptarmigan and grouse, used velocity for mirroring through turns, limited pitch in both directions, and replaced the inverted landing and tumbling behavior.
- Shared the pose layout between the packer, Phaser and CSS previews. Use clean flight cells in the title, briefing and field guide; missing clips now fail validation rather than disappearing. Corrected overlapping rows in regional scenery and isolated the irregular winter log and snow frames without modifying source art.
- Added seeded launches, altitude control, glide cycles, staggered alarm responses, idle shifts, flock spacing, departure and return approaches. Distant birds no longer occupy a slot indefinitely. Game time, animation and effects freeze on pause, and layout changes preserve the in-flight position relative to the viewport.
- Added shallow-water ripples, contact shadows, weather details, legible compact HUD styling, functional display options and a separate visual random stream. The opening wave now reaches the HUD, and the briefing loads under a Pages subdirectory.
- Reviewed phone and desktop captures. Reframed the phone title, matched the progress thumbnail to the current map, refined snow, branch and water placement, and scoped confirmed resets to game-prefixed browser storage. Eight focused production-preview browser tests cover these paths and controls.
- Validation: `npm run check` (93 Vitest checks and production PWA build), `npm run validate:assets`, and new Chromium coverage in `npm run test:e2e` for motion reduction and a winter flight, landing and return. The browser fixture checks the direction actually shown by the illustrated atlas, not only the movement plan.

## Completed work

- Replaced runtime oscillator tones with a complete offline `AudioBuffer` architecture: seven independently configurable/mutable buses, cached decoding, bounded voices, smoothed fades, pause/resume, cleanup generations, autoplay-safe unlocking, spatial pan/depth/occlusion filtering, live-following Husky voices, sparse seeded bird calls, habitat ambience, semantic weapon/score/bird/dog/environment routing, and adaptive menu/briefing/hunt/final/results music.
- Created 42 original procedural audio masters and compact Ogg derivatives without external recordings. Added checksum-backed provenance, `AUDIO_SOURCES_AND_LICENSES.md`, audio asset generation/validation, PWA Ogg precaching, live settings/mute/reduced-ambience controls, browser telemetry, and pure tests for buses, spatial projection, routing, licenses, and offline availability.

- Desynchronized all looping bird animations with deterministic per-member start frames and restrained family-specific playback rates while preserving frame-zero authored timing for reveal, alert, pre-takeoff, takeoff, landing, hit, and falling one-shots. Added restart guards, reduced-motion static frames, seeded Alaskan Husky loop phase/rate, live development animation telemetry, pure unit coverage, and multi-flock browser assertions.

- Refactored flock planning so leaders retain shared species, destination/surface, formation, flight profile, direction, and disturbance intent while every member receives a stable `individualVisualSeed`, biological variant, bounded visual treatment, scale, animation phase/rate, pose preference, speed/reaction/glide offsets, local path amplitude, and formation jitter.
- Added species-authentic flock rules: Snow Goose guarantees visible white/blue morph mixing; Willow Ptarmigan stays season-consistent and surface-aware; crane rust staining varies naturally; drake/hen species retain explicit art; and similar-sex geese use adult/juvenile, size, posture, phase, and behavior differences rather than invented sex colors.
- Expanded all 16 production atlases to a fixed two-biological × two-individual-treatment × sixteen-pose budget (64 named frames). Added eleven original hen/female/juvenile keyed masters to replace legacy whole-sheet sex/age modulation, restrained alternate palette treatments without hue shifts, exhaustive atlas-combination validation, deterministic member tests, active-roster telemetry, and multi-flock Playwright captures.
- Added `docs/individual-bird-variation.md` with the leader/member contract, biological rules, asset budget, and seeded browser fixture.

- Replaced the former field-dog artwork with an original, research-informed working Alaskan Husky: a clean binary-alpha 512×512 atlas, sixteen semantically named frames, JSON metadata, preview strip, retained keyed/source master, production prompt, and official-reference license manifest.
- Moved the dog animation contract into typed data and deterministic pure patrol/flush phase functions. The Phaser adapter now aligns an authored paw contact to scene-map paths, preserves seeded cadence, responds to direction changes, uses bound/reaction/watch/run poses for actual flush events, celebrates results, respects authored prop depth, recomputes scale/contact after resize, and substitutes static poses/lift-free motion when reduced motion is active.
- Added Alaskan Husky telemetry, accessible naming, a restrained menu cameo, explicit PWA assets, manifest/asset validation, unit coverage, responsive Playwright assertions, and `docs/alaskan-husky.md`.

- Added an explicit species/family/state/surface/contact compatibility model. Initial state and surface are now selected together; grounded flock offsets are reprojected in normalized scene-map space; unsupported members are reduced rather than floated; and no ordinary wave may begin airborne.
- Authored state-specific feet, belly, waterline, branch-grip, concealed-baseline, and airborne-center contacts in the bird sprite manifest. Surface-bound Phaser sprites align that contact to the mapped point, assert alignment in development, retain their anchor after responsive resize, and report contact telemetry for browser verification.
- Routed descent and return landings to compatible mapped water, ground, shore, rock, snow, or low-branch anchors. Added all-family deterministic tests, asset validation, six representative Playwright surface-contact screenshots, and `docs/bird-surface-anchoring.md`.

- Replaced shared regional prop-coordinate templates with 96 individually authored, stable placements across all twelve backgrounds. Every plant, rock, log, branch, snow element, and shoreline piece names a compatible semantic scene-map region and carries typed layer, perspective, scale, origin, occlusion, wind, bird-relation, and dog-pass metadata.
- Moved prop rendering and responsive layout out of `HuntScene` into `ScenePropSystem`. Prop depth now follows layer and perspective; grounded birds combine state and environmental occlusion for targetability, while birds and the dog move naturally behind or in front of nearby mapped cover.
- Extended `?debugSceneMap=1` with prop anchors, bounds, layer/depth labels, occlusion polygons, invalid-placement diagnostics, and actor/prop depth relationships. Added placement/depth telemetry, pure validation/occlusion tests, six-family Playwright screenshots, and `docs/scene-props.md`.

- Replaced rectangular surface/Y approximations with typed, deterministic semantic scene maps authored against all twelve 1280×720 production plates. Pure geometry supports surface lookup, polygon/path sampling, no-spawn rejection, projection, depth/scale/occlusion metadata, and cover-aware responsive coordinate transforms; Phaser only adapts those results to world coordinates.
- Anchored water, ground, shoreline, river-edge, rocky-coast, and low-branch birds to mapped visible image features. Surface-bound birds reproject while moving and relayout from normalized anchors after resize; the field dog now follows a location-authored curved/segmented corridor instead of a fixed `0.94 × height` line.
- Added `?debugSceneMap=1` visualization for semantic regions, depths, paths, samples, no-spawn polygons, occlusion hooks, and the current selection. Added DOM telemetry for region id, depth, selected world position, dog path, and dog world position, plus unit and Playwright coverage across desktop/mobile cover crops.
- Documented the schema and tracing workflow in `docs/scene-maps.md`; asset validation now validates the checked-in map catalog as well as the twelve source plates.

- Added authored-facing metadata for every bird atlas and a pure facing transform so left- and right-authored sheets both match flight direction. Grounded flock members receive alternating deterministic idle facings, while takeoff, flight, landing, and circling-return states always face their actual motion.
- Replaced generic Y-coordinate starts with deterministic location-specific water, shore, mudflat, marsh, tundra, snow, forest-floor, rocky-coast, river-edge, and low-branch spawn zones. Species preferences, behavior surfaces, and scene-visible surfaces are intersected before planning; alpine now correctly excludes spruce grouse and supports ptarmigan only.
- Matched initial animation states to selected surfaces, preventing swimming/diving poses on dry ground and walking/foraging starts in open water.
- Generated eight original 4×4 regional foreground atlases (128 props total), including four water/shore occluders per atlas; retained keyed sources and prompt records, produced 1024×1024 alpha sheets, and mapped them across all 12 locations.
- Added a fourth waterline/shore depth plane in front of resting birds, while keeping takeoff and airborne birds above it. Added unit coverage for facing, surface-aware starts, habitat intersection, zone compatibility, atlas diversity, and spawn placement.

- Replaced the flight-only bird runtime with a deterministic surface → dog disturbance → alert/reveal → takeoff → species flight → landing/escape state system. Pure planning, transition, targetability, and vectors live in `src/core/birds`; habitat, behavior, scoring, and atlas definitions stay in `src/data`; Phaser adapters live in `src/game/entities` and `src/game/systems`.
- Archived the ten superseded 512×512 flight sheets under `assets/references/current-implemented-bird-sheets` with their original layout contract, manifest, repository provenance, and SHA-256 checksums before runtime replacement.
- Built complete original behavior atlases for all 16 roster species, including the protected Spectacled Eider. Every species has two explicit variants, 32 named frames, a production atlas/JSON pair, and a deliberate four-frame Field Guide preview; crane uses larger logical frames for its conceal/reveal/upright/run sequence.
- Added family-specific starts and motion: dabblers spring from shallow water, divers and sea ducks dive and water-run, geese graze/sentry/run in formations, grouse and ptarmigan make short landing-prone flushes, and crane has a readable upright 2× bonus window before takeoff.
- Added state-specific display origins, scales, depth, occlusion, and ellipse hitboxes; protected Spectacled Eider is fully illustrated, visibly flushes, never awards points, and carries a 1,500-point penalty.
- Added `npm run pack:birds` and expanded asset validation to all 16 atlas dimensions, 32-frame named metadata, required states, preview strips, scene plates, dog sheet, and habitat atlases. Chroma sources and processed alpha sheets remain separate from production outputs.
- Added deterministic behavior tests for seeded flocks, habitat filtering, dabbler/diver differences, upland landing/return, crane reveal, targetability, crane scoring, and protected penalties. Browser telemetry now records surface, initial/current state, dog flush, target state/position, and confirms no generic fallback.
- Added `docs/bird-animation-system.md` and `docs/species-behavior.md`, refreshed architecture/art/pipeline/README documentation, recorded natural-history sources, and verified official conservation/regulatory links on 2026-07-20 with the in-game disclaimer intact.

- Preserved the user-supplied 12-location Alaska scene reference pack under `assets/references`, including all 36 photos, the area-menu reference, README, and source/license CSV.
- Generated twelve original, reference-informed 16-bit Alaska gameplay plates with distinct regional landforms, vegetation, water, weather, and seasonal palettes; retained full-resolution source outputs and emitted 1280×720 production PNGs.
- Generated and keyed the original legacy 16-frame field-dog sheet plus three eight-frame wetland, forest/alpine, and arctic/winter habitat prop atlases; the dog sheet was later superseded by the named Alaskan Husky atlas above.
- Added a data-driven scene-art manifest covering every location, normalized mid/foreground prop placements, responsive cover scaling, a far/near bird depth split, a dog ground route, and periodic dog movement above the foreground plane.
- Added scene-manifest unit coverage, background/dog/habitat dimension validation, live browser telemetry for location/background/layer state, asset-request assertions, and desktop/mobile visual QA.
- Preserved the user-supplied 69-photo, 10-species reference collection by moving it from disposable `dist/assets` to `assets/references`, retaining its category and license manifests.
- Generated ten original 4×4 pixel-art flight sheets with four animation frames across four documented sex, morph, age, or seasonal variants; retained keyed generation sources and produced validated 512×512 transparent gameplay PNGs.
- Added a data-driven bird sprite manifest, deterministic illustrated-species and variant selection, correct directional flipping, per-species display/hitbox tuning, animated Phaser flight, and animated field-guide previews.
- Added Common Goldeneye, Canada Goose, and Snow Goose field-guide records after verifying broad game-bird context against official 2026 USFWS and current ADF&G sources on 2026-07-20; the in-game legal disclaimer and no-fixed-limits policy remain in force.
- Added sprite manifest/unit coverage, PNG dimension validation, live illustrated-spawn and field-guide browser assertions, all-page-error failure handling, and a fix for the optional Phaser physics teardown error found during visual QA.
- Configured Workbox to precache all ten bird sheets and the existing concept art; production now precaches 19 entries (about 5 MB), so installed offline play retains the new artwork.
- Fixed the localhost MIME failure: a project-local `python -m http.server` process was serving raw `src/main.ts`, which Linux labeled `text/vnd.trolltech.linguist`.
- Configured Vite development at `http://localhost:8000` with host enabled, strict port ownership, and no-cache development responses. The correct command is `npm run dev`; transformed `src/main.ts` is now `text/javascript`.
- Added a lifecycle-safe `BrowserInputProvider` that emits normalized absolute aim, trigger down/up, reload, pause, and fullscreen actions through the existing abstract input contract.
- Made mouse/keyboard the automatic controller-free fallback, with one-shot primary-pointer firing, pause/results/menu gating, resize-safe world-coordinate conversion, focus restoration, and listener cleanup across hunt transitions.
- Added development cleanup for stale same-origin service-worker registrations and project/workbox caches.
- Expanded Playwright coverage for Vite MIME responses, console module failures, menu safety, hunt startup, aim, exactly-once firing, pause/resume, resize, keyboard controls, and production loading.
- Hardened hunt restarts and exits so disconnected browser providers and destroyed Phaser instances cannot be reused, and made forbidden MIME/module console messages fail the entire Playwright test lifecycle.
- Diagnosed a second occurrence after the same long-lived terminal relaunched `python -m http.server` as PID 284442. Stopped only that project-local process, restarted Vite on port 8000, added an explicit SVG favicon, and added browser coverage for its successful MIME response.

## Repair files and validation

- Offline spatial-audio validation: `npm run validate:assets`, `npm run check` (60/60 Vitest assertions), and `npm run test:e2e` (15/15 Chromium) passed on 2026-07-22. Browser telemetry verified a running user-unlocked `AudioContext`, live bus/mute changes, distinct shot/miss/reload/empty routing, mapped bird-wing and Husky-bark spatial values, and suspend/resume. All 42 Ogg files appear in the generated service-worker precache; runtime audio totals about 968 KiB and the PWA now precaches 128 entries (about 35.0 MiB). Representative file probes passed and the shot master peaks at −2.1 dBFS. Browser plugin was unavailable, so repository Playwright supplied desktop settings/hunt screenshots and console/page-error checks; the existing non-failing Phaser bundle-size warning remains.
- Deterministic loop-phase validation: `npm run validate:assets`, `npm run check` (49/49 Vitest assertions), and `npm run test:e2e` (14/14 Chromium) passed on 2026-07-22. Playwright captured the seeded Snow Goose, Mallard, and Spruce Grouse multi-bird flocks and verified live animation key/frame/phase/rate/start-count telemetry without continuous loop restarts. PWA precache remains 86 entries (about 34.1 MiB); the existing non-failing Phaser bundle-size warning remains.
- Deterministic individual-variation validation: `npm run validate:assets`, `npm run check`, and all 14 Chromium e2e tests passed; the e2e suite was split into four grep groups after the execution harness terminated the monolithic command at its per-command runtime ceiling after 9 passing tests. Vitest passed 44/44 assertions. Playwright captured reproducible 1280×720 Snow Goose, Mallard, and Spruce Grouse flocks and asserted unique seeds/scales/phases, both pose/treatment choices, required Snow Goose morph mixing, and byte-identical replay telemetry.
- Browser plugin was unavailable, so repository Playwright provided the required rendered QA. The three flock captures showed no framework overlay or relevant console/page errors. Snow Goose white/blue morphs are visibly mixed; Mallard and Spruce Grouse preserve biological marks while varying pose, phase, treatment, and scale. The final PWA precaches 86 entries (about 33.3 MiB); production bird atlas PNGs total about 9 MiB. The existing non-failing Phaser chunk-size warning remains.
- Image-generation asset workflow: the built-in tool produced eleven new keyed hen/female/juvenile masters on 2026-07-22. Corresponding adult sheets were used only as pose-layout and pixel-scale edit references; species marks followed Cornell Lab identification references recorded in the prompt log. The packer normalizes generated chroma backgrounds, preserves alpha, and applies only a restrained non-hue alternate treatment.

- Alaskan Husky validation: `npm install` audited 474 packages with 0 vulnerabilities; `npm run typecheck`, `npm run lint`, `npm test` (42/42), `npm run validate:assets`, `npm run build`, `npm run test:e2e` (13/13 Chromium), and `npm run check` passed. Production-preview Playwright passed 10/10 applicable flows with three expected development-fixture skips. Workbox precaches 86 entries (about 29.9 MB), explicitly including the production husky atlas, JSON, and preview. The known non-failing Phaser bundle-size warning remains.
- Browser plugin was unavailable, so repository Playwright provided rendered QA at 1280×720 across wetland, forest, tundra, and snow plus 390×844 snow/mobile. The screenshots show the agouti silhouette readable on all four palettes, mapped paw contact, correct left/right flip, and full mobile bounds. An initial opaque montage background and a left-edge mobile clip were found during QA and corrected before final validation.
- Husky fidelity ledger: official Denali references support the final sturdy body, long legs, compact feet, dense coat, working gait, varied agouti markings, and naturally carried tail. The sprite intentionally avoids a show-ring mask, harness/collar, sporting-dog outline, or copied reference pose. Search/flush silhouettes remain larger and simpler than the source photographs for gameplay readability.

- Scene-prop phase validation: `npm install` audited 474 packages with 0 vulnerabilities; `npm run typecheck`, `npm run lint`, `npm test` (32/32), `npm run validate:assets`, `npm run build`, `npm run test:e2e` (10/10 Chromium), and `npm run check` passed. Six 1280×720 Playwright captures cover wetland, forest, coastal, tundra, alpine, and snow layouts; mobile debug QA at 390×844 verifies in-bounds prop, bird, and dog telemetry after cover-crop resize. Browser plugin was unavailable, so repository Playwright was used. The known non-failing Phaser bundle warning remains.

- Semantic scene-map validation: `npm install` audited 474 packages with 0 vulnerabilities; `npm run typecheck`, `npm run lint`, `npm test` (28/28), `npm run validate:assets`, `npm run build`, `npm run test:e2e` (9/9 Chromium), and `npm run check` passed. Workbox precaches 81 entries (about 29.8 MB). Playwright visual QA at 1440×900 and 390×844 used `?debugSceneMap=1`, showed aligned polygons/paths and in-bounds bird/dog telemetry after cover-crop resize, and reported no console or page errors. The Browser plugin was unavailable, so repository Playwright was used.

- Regional habitat/facing validation: `npm run check` passed with 23/23 Vitest assertions; `npm run validate:assets` passed for all 16 bird atlases, 12 scene plates, the then-current dog sheet, three retained legacy habitat sheets, and eight new regional alpha atlases. Development Playwright passed 8/8 and production preview passed 7/7 applicable flows with the development-only MIME assertion skipped.
- Visual QA used Playwright Chromium because the Browser plugin was unavailable. Desktop captures at 1440×900 covered Copper River, Y–K Delta, Aleutian coast, Southeast rainforest, and winter willow; mobile QA used 390×844. All reported four scene layers, no console/page errors, and zero mobile overflow. A first-pass waterline mismatch was fixed by reducing that plane to a thin 12% vertical scale at 72% opacity.
- Accepted concept/final fidelity ledger: mountain/sky flight space, braided or coastal water, irregular foreground cover, water birds, dog corridor, and upright crane remain aligned. Regional vegetation now varies by setting; grounded flocks mix idle facings; flight facings follow actual motion. HUD copy and layout are unchanged. The playable runtime still uses smaller target sprites than the illustrative concept so flock density and hit testing remain practical.

- Bird-behavior phase validation: `npm run validate:assets` passed for 16 atlases/JSON maps/previews, 12 scene plates, the then-current dog sheet, and three habitat atlases. `npm run check` passed with 18/18 Vitest assertions; development Playwright passed 8/8, including explicit touch input and seeded crane reveal-to-flight ordering checks; production Playwright passed 7/7 applicable flows with the development-only MIME check skipped.
- Browser plugin was not available, so repository Playwright was used as required by the frontend testing skill. Desktop QA at 1440×900 showed water/ground flocks, dog-triggered crane and goose flush telemetry, state-aware target coordinates, and airborne wing cycles. Mobile QA at 390×844 showed 16 illustrated guide cards with no horizontal overflow. No application console/page errors occurred; the only messages were headless Chromium WebGL readback performance warnings during screenshots.
- Accepted concept/final fidelity ledger: both retain the Copper River braided-water middle depth, distant snowy mountains, broad sky flight lane, dense foreground reeds/logs, dog search corridor, water birds, and upright crane reveal. The final intentionally adds the playable HUD/reticle, packs more birds into deterministic flocks, and uses the existing three-layer scene plate rather than baking birds or dog into the background.
- Production Workbox precaches 73 entries (about 25.97 MB), including all 16 atlases, metadata, previews, and location art. The known non-failing Phaser chunk-size warning remains.

- Scene-art phase files: `src/data/scene-art.ts`, `src/data/scene-art.test.ts`, `src/game/HuntScene.ts`, `src/main.ts`, `scripts/validate-assets.ts`, `tests/e2e/game.spec.ts`, `assets/generated/`, `assets/references/Alaska_Duck_Hunt_Reference_Pack/`, `assets/runtime/{scenes,characters,habitat}/`, `docs/art-pipeline.md`, `README.md`, and this progress log.
- `npm run validate:assets`: passed for 10 bird sheets, 12 scene plates, one dog sheet, and three habitat atlases.
- Scene-art validation: `npm run typecheck` and `npm run lint` passed; Vitest passed 10/10 across three files; development Playwright passed 5/5; `npm run check` and the production PWA build passed; production Playwright passed 4/4 applicable tests with one expected development-only MIME test skipped.
- Browser visual QA: Chromium at 1440×900 and 390×844 loaded the Copper River hunt with the correct plate, three declared scene layers, animated dog, four illustrated birds, near/far flight telemetry, and no console or page errors. The original concept/final fidelity ledger retained the open sky lane, distant snowy mountain band, braided-water middle depth, foreground dog corridor, and irregular cover silhouettes while intentionally omitting HUD and characters from the opaque art plate.
- Production Workbox precaches 35 entries (about 21 MB), including all scene plates and animation atlases. The only build note remains Vite's non-failing large Phaser chunk warning.
- Files changed: `vite.config.ts`, `playwright.config.ts`, `src/vite-env.d.ts`, `src/core/input.ts`, `src/game/HuntScene.ts`, `src/main.ts`, `tests/e2e/game.spec.ts`, `README.md`, and this progress log.
- `npm install`: passed; 474 packages audited, 0 vulnerabilities.
- `npm run typecheck`, `npm run lint`, `npm test`: passed; Vitest 7/7.
- `npm run test:e2e`: passed in development, Playwright 5/5 on Chromium.
- `npm run build` and `npm run check`: passed; production PWA emitted to `dist/` (only the known Phaser chunk-size warning remains).
- Production preview: Playwright 4/4 applicable tests passed (1 development-only MIME test skipped); independent Chromium smoke check loaded the menu with no console or page errors.
- Header verification: `/` returned `text/html`; `/src/main.ts` returned `text/javascript`, both with `Cache-Control: no-store` in development.
- Final live-process verification replaced project-local `python -m http.server` PID 278701 with Vite PID 281671 for development testing; both project servers were stopped cleanly after validation.
- Final validation after lifecycle hardening: `npm install`, `npm run typecheck`, `npm run lint`, `npm test` (7/7), `npm run test:e2e` (5/5 development), `npm run build`, production Playwright (4/4 with 1 expected skip), and `npm run check` all passed. The only production smoke warnings were Chromium headless WebGL readback performance messages.
- Follow-up browser validation after the server was relaunched: `/src/main.ts` returned `200 text/javascript`, `/assets/icon.svg` returned `200 image/svg+xml`, Chromium passed 5/5 tests, and `npm run check` passed. Vite was deliberately left running on port 8000 for immediate manual retesting.
- Bird-sprite validation: `npm run validate:assets` passed for all ten 512×512 sheets; Vitest passed 8/8; development Playwright passed 5/5; production Playwright passed 4/4 applicable tests with one expected development-only skip; `npm run check` and the production PWA build passed. Seeded Chromium visual QA rendered four animated birds plus ten guide cards with zero page errors or failed requests.

- Inspected the initial repository, Node/npm/Git toolchain, and GitHub authentication.
- Confirmed a clean `main` branch with only the initial README and MIT license.
- Generated the original full-screen Copper River Delta gameplay art-direction concept.
- Selected TypeScript, Phaser 3, Vite, Vitest, Playwright, ESLint, Prettier, and a static PWA architecture.
- Implemented the playable splash → menu → campaign/modes → briefing → hunt → results flow.
- Added mouse, keyboard and touch-pointer play, reload, pause, fullscreen, scoring, combos, protected-bird penalties, synthesized audio, animated birds and responsive HUD.
- Added deterministic RNG/round plans, scoring, input/controller translation, versioned saves/migration/recovery, and seven unit tests.
- Added twelve habitat records, nine selectable modes, a field guide, settings, achievements/records screens and controller simulator.
- Added offline PWA generation, CI/Pages workflow, asset scripts, screenshots, and the full required documentation set.

## Current architecture

- Phaser provides the responsive playfield; accessible DOM overlays provide menus/settings. Pure strict TypeScript modules under `src/core` own deterministic domain logic.
- Original visual direction: crisp 16-bit-inspired Alaska landscapes, navy/glacial-blue/spruce/lichen/safety-amber palette, clipped-corner HUD panels, and four explicit scene-art planes (background, regional midground, waterline/shore occlusion, and foreground) around state-dependent bird/dog depths. Opaque location plates, transparent regional habitat occluders, and character sheets are mapped in `src/data/scene-art.ts`; Phaser remains the presentation adapter.

## Commands that work

- `node --version` (v22.22.2)
- `npm --version` (10.9.7)
- `git --version` (2.55.0)
- `gh auth status` (authenticated as `epi13`)
- `npm run generate:assets`
- `npm run validate:assets`
- `npm run check`
- `npm run test:e2e`

## Tests that pass

- Vitest: 37 tests passing across 9 files.
- Playwright: 11/11 Chromium development flows, including six semantic surface-contact screenshots and mobile scene-map relayout.

## Known issues

- Phaser remains a large browser bundle (about 343 kB gzip); Vite reports a non-failing chunk-size warning.
- The 16-species gameplay roster is complete; natural-history simplifications and all score/timing values remain fictional game tuning.
- Physical ESP32 Zapper hardware remains under development; BLE/Serial transports are still future adapters. Mouse, keyboard, touch-pointer, gamepad architecture, and the simulated-controller pathway remain available.

## Next steps

- Final Git review, commit, push, and GitHub Pages status check.

## Latest implementation branch

- `feat/complete-hunt-modes` — typed data-driven hunt modes from setup through
  deterministic simulation and mode-specific results.

## Complete hunt-mode system (2026-07-22)

- Added the JSON-safe `RoundConfig` contract, validation, pass/fail evaluation,
  nine distinct mode generators, content-compatible species pools, and stable
  UTC Daily Seed generation.
- Replaced the generic mode continuation with Campaign map routing, preserved
  setup forms, configurable Practice/Custom builders, actual target artwork,
  and briefings that reflect location, time, ammunition, weather, visibility,
  penalties, targets, and lookalikes.
- `HuntScene` now consumes RoundConfig for timers/endless play, ammunition and
  reload budgets, target/non-target/protected scoring, objectives, visibility,
  and results. `BirdSpawnSystem` consumes configured pool weights, flock caps,
  cadence, speed, and endless escalation.
- Added mode-specific bests, UTC daily-result persistence, Campaign-only
  progression, same-settings restart, next Classic round, and mode-specific
  results statistics/actions.
- Added 15 pure configuration tests and Playwright coverage that reaches a live
  configured hunt in every mode.
- Final validation passed: asset validation, `npm run check` with 75/75 Vitest
  tests and the production PWA build, 37/37 development Playwright tests, and
  11/11 production mode/setup/results Playwright checks.

## Start screen and main menu redesign (2026-07-22)

- Replaced the docs-only splash illustration and CSS/glyph menu wildlife with a layered Copper River production scene, animated Mallard preview sprites, and the packaged Alaskan Husky preview.
- Added first-launch versus returning-campaign actions, direct Hunt Modes/Field Guide/Settings access, actual local progress summaries, offline/legal status, and six clearly separated menu destinations.
- Added responsive compositions for widescreen, 4:3, tablet, portrait phone, and landscape phone plus static reduced-motion wildlife placement.
- Preserved the generated design concept, prompt/brief, palette, lossless scene master, and licensing notes under `assets/generated/ui/start-screen`; the runtime WebP is under `assets/runtime/ui` and included in PWA precaching.
- Added live persistence for best score, best accuracy, completed hunts, total valid hits, species identification, and the next campaign location.
- Browser plugin availability was checked; it was not installed, so visual QA used the repository's Playwright/Chromium setup as the documented fallback.
- Validation: `npm run validate:assets`, `npm run check` (60/60 Vitest tests plus production build), and the full 26/26 development Playwright suite passed. Production front-door coverage passed for first/returning launch, keyboard, touch, reduced motion, all required viewport shapes, Field Guide navigation, and packaged WebP delivery.

## Complete 12-area campaign progression (2026-07-22)

- Added a pure campaign progression module with the canonical twelve-area
  route, fictional per-location objectives, sequential unlocking, replay,
  mission ratings, best results, Continue selection, finale handling, and
  defensive recovery.
- Upgraded the save to version 3. Legacy `matsu-wetlands` and former
  index-based campaign keys migrate without losing unrelated records or
  settings; all new campaign writes use the versioned serializer.
- Campaign map, briefing, menu, and results now consume the same persisted
  progression. Area-four failure remains locked, passing immediately saves and
  unlocks area five, and the twelfth pass ends without a nonexistent next area.
- Browser QA uses repository Playwright because the Browser plugin is not
  available in this workspace.
- Validation: asset validation passed; `npm run check` passed with 86 Vitest
  assertions and a production PWA build; all 38 Chromium browser tests passed,
  including deterministic area-four failure, area-five unlock, and reload.

## GitHub Pages deployment recovery (2026-07-23)

- Corrected the Husky browser assertion to accept the canonical `clear`,
  `behind`, and `front` prop-depth relations, removing the hosted CI-only
  failure that prevented the Pages artifact from being uploaded.
- Added explicit Pages configuration and a production artifact gate that
  rejects source `/src/main.ts` references and missing packaged icons.
- Stabilized hosted contact QA by recording deterministic surface-state history
  instead of asserting a transient state after a bird has begun takeoff.
- Documented that repository Pages must use GitHub Actions rather than the
  legacy `main /` source.

## Live round and campaign integration (2026-12-26)

- Moved shot and reload accounting, bonuses, keyboard movement, clocks, campaign search and release timing, spawn cadence, landing, placement and flock formation into MNCS. The round adapter reads immutable records through generated accessors and resets the WebAssembly arena after each transaction.
- Expanded mncs-engine to 4fa63c9 with segment projection, half-open ray crossing and interpolation. Against the original logic, 40,328 geometry results and 1,600 seeded flocks matched. The checked-in parity tests also cover 6,624 placements and 12,288 save recovery cases.
- Fixed duplicate Workbox entries that left the installed cache empty. Production now has 129 unique cache URLs. Added a production-only offline test to CI.
- Verified eight native game tests, six native engine tests, 60 stdlib integrity tests and 145 web unit tests. The game still uses Phaser for presentation and TypeScript for browser services, content and scene orchestration. No compiler source changes or deployments were made.

## Seeded flock records and setup (2026-12-26)

- Moved the leader and per-member draw schedules, spacing, visual variations, and biological policies to hunt.flock. Named forks use the full parent counter and advance independently.
- Moved difficulty scaling, weather visibility, mode timing, spawn weights, magazine and flock limits, and custom range checks to hunt.setup. Authored species content remains data-driven.
- Verified 2,048 flock sequences and 1,080 round configurations against 7a0b0d6, including the following draw after each flock. Ten native tests and 147 Vitest checks passed.

## Patrol and weighted selection (2026-12-26)

- Moved the husky patrol, motion and scent approach to hunt.dog. Compared three full patrol cycles (29,400 millisecond ticks) with 7a0b0d6. The comparison caught a missing duration field, now restored.
- Moved weighted selection to hunt.selection. The browser packs bounded binary64 views and releases each temporary cursor after reading it. Verified 2,048 selections and subsequent draws against the original, including lists with 1,000 entries.
- Removed a signed 32-bit overflow in the inclusive flock width and tested large integer ranges against the original planner.
- Ran 11 native tests and 152 unit checks. Verified all 129 precached files against the production build and played the extracted ZIP offline in Chromium at 1280×720. Firing, reloading and pausing worked with no console errors.

## Shot resolution and habitat placement (2026-12-26)

- Moved role precedence, penalties, target multiplier rounding, classic victory and endless mistake limits into one MNCS shot result. Round completion now computes both accuracy measures, bonuses and elapsed seconds in MNCS.
- Replaced the scene's depth sort with a stable scan using the compiled contact comparator. MNCS now proposes alternating flock slots and evaluates the spacing thresholds after habitat projection.
- Executed the original 7a0b0d6 methods against the port with identical inputs. All 1,024 shot transitions, 36,864 summaries, 2,048 target selections and 2,048 packing scenarios matched, including 28,306 attempted positions. The committed tests cover the shot digest and boundary cases.
- Verified 14 native game tests and 156 unit tests. Recompilation produced the identical generated module. Original art and audio files are unchanged.

## Bird movement and campaign waves (2026-12-26)

- MNCS now integrates surface, launch, flight, approach and falling motion. It decides landing, flight animation cues, idle shifts, repeat departures, flock alarms and retirement. The Phaser adapter applies the resulting coordinates and visual changes.
- Moved campaign signalling, release, retry, spacing, visibility and targeting thresholds into MNCS. The original random stream advances once per released bird and once for the next wave.
- Added a replay harness against the original 7a0b0d6 methods. All 47,104 bird frames and 65,536 campaign updates matched, spanning 1,771 waves. Repeated compilation produced identical bindings. All 18 native tests and 163 unit checks passed.
- Verified 129 unique cached files against the production ZIP and played Classic Hunt offline in Chromium. The 492 tracked files under assets and public remain identical to the original commit.

## Native desktop checkpoint (2026-12-26)

- Started native-mncs from 1300973. Added an MNCS desktop entry and display list, a native C11 build, input replay and Linux packaging. No web artifacts enter the executable.
- Added an MNCS surface contract to mncs-engine and an experimental generic SDL3 C ABI provider to mncs-platform. The bridge and remaining gameplay gaps are documented in docs/native.md.
- Verified two native application and two surface contract tests. A scripted hit, reload, pause, resume, timeout and restart matched the expected trace in the extracted package. A 3,801-frame software-rendered run retained 136 bytes of live state per tick.
- The existing npm and Playwright checks cover the web reference. Native verification uses the MNCS runner and the SDL3 replay path.

## Native mode selection and progression (2026-12-26)

- Added nine mode presets, twelve locations, weighted species and protected
  restrictions, briefing controls, UTC daily selection, guided unlocks,
  weather drawing and species-specific flight profiles and animation rates.
- Five desktop tests passed. Both Classic and nine-mode SDL replays passed
  from the extracted Linux archive. Dummy-driver startup also reached the
  live loop. Interactive hardware and save-file round trips remain untested.
- The native build is independent of the browser toolchain. The reference
  web sources and the C platform bridge remain. See docs/native.md for gaps.

## Native guided encounters (2026-12-26)

- Ported 12 dry patrol paths and 36 cover pockets, with regional species
  filters, weighted repeats, lookalike waves and fallback targets.
- Connected dog.seek, cover timing and staggered pairs to the native loop.
  The dog follows the mapped path and signals before birds become shootable.
  The native takeoff curve and disturbance markers are approximations.
  Foreground cover sprites, overlapping flocks and full flight states remain.
- Seven desktop tests passed, including water timing and lookalike fallback.
  Three SDL traces matched from a freshly extracted package. Guided covers
  an early miss, pause, successful flush, repeat shot and the next pocket.
- Fixed the SDL provider's layout projection for persistent Boolean fields.

## Native regional foreground and patrols (2026-12-26)

- Ported 96 general placements and 33 mission-only props using all eight
  supplied regional atlases. Open water remains free of floating plants.
  Wind uses the original prop phases, gusts and signal-driven rustle.
- Added anchored rotation and opacity to the engine surface and SDL renderer.
  The husky follows the authored dry paths in all modes, including the patrol
  pace cycle, endpoint turns and prop depth rules. Bird emergence still uses
  a 250 ms depth window. Exact occlusion and ground shadows remain open.
- Three engine surface tests and nine desktop tests passed. Replayed Classic,
  all modes and guided events from the extracted Linux package and rendered
  all twelve areas through Custom Hunt.

## Native audio and motion settings (2026-12-26)

- Ported the seven mixer buses, default gains, per-channel mute, reduced
  ambience and motion controls. Preferences use previously unused checkpoint
  bits. The low twelve campaign bits remain compatible with old saves.
- Routed existing game music, regional ambience, shot feedback, reloads,
  calls and guided cues through engine surface audio commands. The native
  package contains all 42 original Ogg files byte-for-byte. Spatialization,
  voice overlap, some events and physical listening checks remain open.
- Four surface tests and eleven desktop tests passed. Five SDL replays
  matched from the extracted package, including two processes sharing a
  temporary save and producing identical settings images with dummy drivers.

## Native cutover, guide and held input (2026-12-26)

- Preserved the unchanged web implementation, generators and historical
  tests in a separate mncs-port worktree at 1300973. Removed the web
  sources, package manifests, generated browser binding and Pages workflow
  from native-mncs. The hosted workflow verifies inputs. Full build and
  replay require the private sibling dependencies in docs/mncs.md.
- The native field guide presents all sixteen species, original behavior
  notes, identification details, protection warning and source dates. G
  opens the guide. Held WASD and arrow keys now drive the original aim
  kernel and an idle pointer no longer resets keyboard aim.
- make check and native-package passed. The 33 rules tests include all 690
  transition cases. Thirteen desktop tests passed. Seven replays matched
  from a freshly extracted ELF archive. The package launched from another
  directory using dummy SDL drivers. Verified 492 source and runtime media
  files and compared all 42 packaged audio clips to their originals.
- Reference-only npm run check passed 163 tests and built the web bundle.
  npm run test:e2e passed 57, with the production-only PWA test skipped.
  These results do not prove native gameplay parity.
- The current platform dependency is 64f4bb2. Bird lifecycles, shot
  occlusion, history, controls, audio fidelity and removal of the C
  provider remain incomplete. No publication or deployment was performed.

## Native flight and shot lifecycle (2026-12-26)

- Replaced the desktop hit mask and clock-derived target coordinates with
  persistent actors. Species profiles now drive takeoff style, climb,
  altitude, acceleration, glide, variant, animation rate and scale.
  The same actor drives picking, scoring and rendering. A shot holds the
  hit cell for 180 ms before gravity-free arcade descent at 230 pixels/s.
- Added authored cover screening, first-exposure tracking and the 220 ms
  takeoff gate. Corrected crane cell size and upland atlas offsets in
  the field guide and hunt. The guided trace tests a blocked shot, an
  exposed takeoff, repeat rejection, descent and a subsequent encounter.
- 33 rules and 16 desktop tests passed. Seven SDL replays matched from
  the extracted archive. A separate 753-frame, 75-second guided run reached
  results with 752 retained bytes after every tick. These checks used
  dummy devices. No new browser changes were made.
- The current group is replaced on each wave. Free hunts still need
  surface starts and flock alarm behavior, and all modes need landing,
  returning and overlapping groups. The C provider remains in use.

## Native overlapping flocks (2026-12-26)

- Two seeded flocks open free hunts. Species profiles determine group
  size, formation and spacing. New arrivals use only vacant slots, with
  a maximum of 18 in Endless and the configured lower caps elsewhere.
  Campaign counts ongoing flights against its limit and tracks exposure
  only for the current encounter.
- Updated Classic and keyboard aim fixtures for the new opening. The
  Classic mallard now earns 130 points. The modes replay then hits a
  non-target scaup and returns to zero.
- All 33 rules and 18 desktop tests passed, including strict cadence,
  active slot preservation and Practice capacity. Seven packaged SDL
  replays passed with dummy devices. A 753-frame Campaign and 601-frame
  Classic run each reached results with 3,032 retained bytes per frame.
- The SDL provider still uses C. Free-hunt surface starts, alarms,
  landings and returns remain outstanding.

## Free-hunt surfaces and flock alarms (2026-12-26)

- Free hunts use species-compatible spans from the twelve authored scene
  maps. Birds use the five atlas layouts for surface poses and move or
  idle before launch. Placement samples a horizontal polygon section or
  one path segment. Full projection and separation remain incomplete.
- The dog picks the closest eligible bird within its sampled radius.
  Only its flockmates hear the alarm. Individual reactions, the dog's
  four flush phases, and timed departures use simulation time.
- Classic now scores 133 on the opening mallard and returns to zero
  after the scaup penalty in the modes replay. The Campaign trace
  retained its existing shots and score.
- make check and native-package passed with 33 rules and 20 desktop
  tests. All seven extracted-package replays passed. Dummy SDL runs
  reached results in 753 Campaign and 601 Classic frames with 3,616
  retained bytes throughout. Physical audio and display remain untested.
- Landing, returning, profile history and the C provider remain open.

## Native landings and returns (2026-12-26)

- Sample species flight durations, landing and return probabilities.
  Anchor approaches to the original mapped span, settle for 620 ms,
  and reverse course for a single planned return before final departure.
- The native suite passed 21 desktop tests, including a seeded Alpine
  ptarmigan through two landings. All seven SDL traces match the prior
  gameplay fields with 4,624 bytes of retained state.
## Bird cutout isolation

- Repacked all 16 bird atlases from complete connected poses, with two transparent pixels on each side. Recovered clipped feather tips without carrying across neighboring poses; title art remained byte-identical. Kept every texture dimension, species/variant key, logical frame origin and scoring contact.
- All 1,024 runtime art cells and 64 preview cells are covered by exact alpha tests. See [Bird atlas isolation](docs/bird-atlas-isolation.md) for the audit and regeneration procedure.

## Integrate upstream artwork and motion (2026-12-26)

- Merged c6ff4d7 into native main. Its browser sources and browser CI
  remain in that parent. Retained the revised art, provenance and offline
  husky art tool. Native CI checks the source media without npm.
- Applied artOffset compensation for mirrored and normal flight and guide
  frames. Checked all 1,024 cells for two clear perimeter pixels and
  agreement with metadata, including 258 shifted cells. Added husky
  variations, species rhythms, speed pulses, lift and dart variation.
- Native checks passed for 33 rules, 22 desktop and 10 engine cases.
  Seven packaged replays passed with dummy devices. The guided launch
  changed by one vertical pixel without affecting outcomes. 753 Campaign
  and 601 Classic frames reached results at 4,624 retained bytes per frame.
- Full weather-driven landscape motion, feather tones and additional
  banking and dog cues from c6ff4d7 still need native implementation.

## Native player records (2026-12-26)

- Added lifetime shots, hits, misses, completed hunts, best accuracy,
  species log and individual high scores for the nine modes. Press P
  on the title screen. Valid hits log immediately, totals at results.
- Extended the SDL checkpoint with opaque words. The original word
  preserves settings and campaign completion. Existing saves migrate
  on change. Seven malformed file lengths were rejected without a write.
- 33 rules and 25 desktop tests passed. All nine packaged SDL replays
  passed, including identical player records across process restarts.
  Dated challenge history and detailed campaign ratings remain open.

## Consolidated asset tree (2026-12-26)

- Moved 124 runtime files into assets/runtime alongside assets/generated
  and assets/references. All 124 retained identical content. Updated
  resource and audio paths, the husky tooling, documentation and hashes.
- All 492 inventory entries, 58 native tests and nine packaged SDL
  replays passed. The archive contained exactly the 81 referenced media
  files, each byte-identical to the working tree. No reference collections
  or production masters were packaged.

## Spatial bird and dog audio (2026-12-26)

- Route bird event sounds from the actual actor and surface, including
  free-hunt takeoffs and both kinds of landing. Dog cues follow the
  mapped dog position. Zero-time input cannot repeat state-entry cues.
- Engine 7cc5a80 supplies stereo weights and low-pass filtering.
  Platform 3d50323 connects the filter to SDL buffers. The handwritten
  C adapter is still required. Depth is estimated from screen height.
  Overlapping instances of the same resource still replace each other.
- 33 rules, 27 desktop and 12 engine tests passed. All nine extracted
  replays passed and all 81 packaged media files matched. An instrumented
  Classic replay checked 1,747 non-silent audio blocks before SDL queueing
  with 756 left- and 991 right-biased blocks. Physical sound is untested.

## Independent sound voices (2026-12-26)

- Ported per-cue limits to the native mixer. Engine d5fe2b6 selects
  one-shot voice slots and loop actions. Platform fb234cf binds the SDL
  streams and keeps them independent across resources.
- A 60-second instrumented Classic replay checked 277 starts across
  eleven cues against their original limits and verified stream identity
  and reuse order. Wingbeats used five streams and ground effects four.
- 33 rules, 28 desktop and 14 engine cases passed. Nine extracted
  package replays passed and all 81 packaged media files matched.
  Replacement currently clears the selected stream immediately. The
  18 ms fade and removal of the C adapter remain outstanding.

## Campaign records and save migration (2026-12-26)

- Press P then C to inspect the best attempt for each habitat. Grade takes
  priority over score. The mission goals still control access independently.
- Platform 54f06dd accepts the previous 128-byte profile as well as the
  original eight-byte save. The 224-byte profile adds twelve result words.
  Eight malformed sizes were rejected without modifying the files.
- Both native suites passed. All 13 extracted package replays passed,
  including a failed Mat-Su hunt followed by an S and Cook Inlet unlock.
  Both journal screens matched after restart. All 81 runtime files matched
  the consolidated asset tree byte for byte.

## Daily Challenge history (2026-12-26)

- Daily briefing shows the most recent completed attempt for the launch
  UTC date. The date reproduces the seed. The all-time best stays separate.
- Platform f294a80 provides an optional dated word. The 224-byte profile
  stays unchanged. Verified neighboring dates remain untouched and the
  dated loader rejects 7, 9, 128 and 224 bytes.
- Both native suites and all 16 packaged replays passed. A 231-point hunt
  restored with both rates at 50%. A zero-point retry kept the high score.
  All 81 packaged assets matched. UTC rollover still requires relaunch.

## Spatial sample processing in MNCS (2026-12-26)

- Engine 8f02cfe owns filter history and both stereo output weights. The
  SDL provider at 3740524 retains the last MNCS frame across blocks.
  The provider still decodes, queues and presents media in C.
- Compared pre-queue float samples for a 601-event replay against the
  previous adapter. All 6,624,000 stereo frames matched byte for byte,
  as did the application trace and final BMP. A deliberately incorrect
  32-bit frame field failed the platform layout check.
- All 16 engine tests, both game suites and all 16 packaged replays passed.
  The 81 runtime assets matched the source tree.

## Bird poses and flight pitch (2026-12-26)

- Restored pose-specific mirroring, wing cycles, surface clips, timed
  launch, banking, gliding, descent and landing in native MNCS. Rotation
  compensates for the packed offsets and bottom-center renderer pivot.
  Reduced motion suppresses pitch.
- Compared the compiled selectors against 1,024 atlas entries and 64
  wing beats. Across 4,001 slopes, the largest difference in clamped
  pitch from the atan2 reference was below 1.6e-10 radians.
- A 601-event hunt matched the previous gameplay trace. Retained state
  grew from 4,872 to 5,160 bytes for pitch and banking in 18 actor slots.
  Both native suites and all 16 extracted replays passed. All 81 packaged
  assets matched. Air cue timing and surface contact anchors still differ.

## Surface contact and hit regions (2026-12-26)

- Supplied sprite profiles now determine contact, scale and shot ellipses.
  Pose changes preserve the ground point. Takeoff keeps the previous
  center, landing approaches the new contact, and perched birds retain
  their branch grip through alert and windup. Free takeoffs remain opaque.
- Checked all 352 compiled hitbox and scale pairs against the original
  16 species and 22 states. Added tests for anchor stability, swimming
  boundaries and a formerly accepted shot below a bird.
- Re-aimed the scripted shots at the adjusted bodies. All replay fields
  except vertical position and retained bytes matched the previous traces.
  The two suites passed 33 rules and 39 desktop cases. All 16 extracted
  replays passed and all 81 runtime resources matched byte for byte.

## Full habitat outlines and flock placement (2026-12-26)

- Engine 93f504d projects normalized points onto open paths and filled
  polygons. Replaced the sampled spans with all 65 polygons, 23 paths
  and 12 sky exclusions from c6ff4d7. Free hunts use depth-based size,
  arc-length sampling, rejection sampling and staggered flock positions.
- Compared 10,548 projections, 1,173 path samples and 4,400 seeded
  placements with an independent calculation. Checked 13,756 contacts
  from 2,400 starts with and without species focus. All 16 species were
  represented. A 603-frame Endless replay reached 60 seconds.
- All 33 rules, 42 desktop and 18 engine cases passed. All 16 extracted
  replays passed and 81 media files matched. Retargeted free-hunt shots
  for the new positions. Classic now scores 131 and Daily scores 240.
- Campaign still uses scripted start anchors. Followers and returning
  birds project onto their original region, without searching neighboring
  regions of the same surface. Scale remains fixed after spawn.

## Campaign cover projection (2026-12-26)

- Bound all 36 cover sites to the original habitat regions. Projected
  leaders and partners must be within 0.055 normalized units of their
  intended positions. Partners must stay at least 17 world pixels away.
  A water cue on rock or shoreline no longer forces a swimming pose.
  Campaign birds use depth-based scale and depart without landing.
- Matched 108 compiled projections against the authored geometry. Tested
  1,200 opening encounters across all 12 areas and repeated them with
  two birds requested. All 3,600 staged birds stayed hidden until release
  and became visible on takeoff.
- All 33 rules and 45 desktop tests passed. The 16 extracted replays
  passed with unchanged inputs. Depth adjustments moved the Mat-Su
  passing result to 1,014 points and the failed result to 256. All 81
  runtime assets matched. The SDL adapter remains a C dependency.

### Keep one asset tree after packaging

- Reject a second public/assets tree during input verification. Clean up
  the temporary packaging directory on exit, including failed builds.
- Verified the duplicate-folder guard in isolation. Ran make check and
  native-package and confirmed no new staging directory remained. All
  16 extracted replays passed and all 81 packaged assets matched the
  source files byte for byte.

### Regional foliage in native hunts

- Restored travelling wind across 12 maps, weather modifiers, four plant
  responses and localized scent recoil. Reduced motion keeps plants still.
- Replaced separately rotated strips after visual review exposed horizontal
  gaps. The second Classic render showed continuous reeds. Native gust
  timing and band sampling differ from the browser implementation.
- Passed make check and native-package with 33 rules and 47 desktop tests,
  all 16 extracted replays, SDL dummy startup and 81 byte-matched assets.
  The platform's C adapter remains a native dependency.

### Live UTC Daily Challenge

- Menus adopt the current UTC day without restarting. Hunts, pauses,
  results and immediate retries retain their original date. The game
  decides when to switch through the platform 13cf9b8 date callback.
- A three-date replay exposed an empty-day restore retaining the last
  score. Clear the previous attempt on transition, preserve the lifetime
  best and check that no file appears for an unplayed day.
- Passed make check and native-package, 33 rules and 47 desktop tests,
  17 extracted replays, dummy SDL startup and 81 packaged asset checks.
  Date jumps were replayed. The SDL provider still uses C.

### Overlapping native loop fades

- Added stable channels for eight ambience loops and five music sections.
  Engine 27ad652 advances reversible linear envelopes in MNCS. Mixing
  uses the existing SDL gain command and preserves immediate mute.
- All 11 engine surface tests, 33 rules tests, 47 desktop tests and 17
  extracted replays passed. Compared all 548 frames against the prior
  commit. Only the retained state size changed, from 5304 to 5416 bytes.
  Verified all 81 packaged assets and SDL startup with dummy audio.
- Gains update per frame. Paused streams restart on resume. Physical
  listening and replacement of the C platform adapter remain outstanding.

### Pause and resume audio

- The MNCS game now suspends loops and effects before issuing audio
  commands, preserves mixer levels and discards held queues on return
  to the title. Uses engine a4c02b7 and SDL provider 2178b47.
- Observed the SDL dummy driver during Classic. All ten paused streams
  resumed with the same identities and queued byte counts. A separate
  exit from pause destroyed all ten queues without resuming them.
- Passed 12 engine surface, 33 rules and 48 desktop tests, make check,
  native-package, 17 extracted replays and 81 asset comparisons.
  Physical listening and removal of the C adapter remain outstanding.

### Keyboard sensitivity and live timing

- Moved held-key mapping and frame timing rules into engine 7b10f87.
  Platform 50c9a19 still polls SDL, reads the clock and applies delays.
- Restored the 0–100 aim slider. Profile word six retains its 16 species
  bits and stores sensitivity above them. Legacy profiles default to 50.
- Passed 14 engine surface, 33 rules and 49 desktop tests, make check,
  native-package, 17 extracted replays and 81 asset comparisons.
  Saved and restored settings screens were byte-identical. Simulated D
  and left arrow input in the live SDL dummy loop with 120 ms stalls
  moved 36 pixels at default and 54 at maximum, then returned to center.

### Native reticle controls

- Restored the open ring and separated arms with engine 752f495. The size
  slider and high-contrast outline persist in profile word six alongside
  sensitivity and species observations. Legacy profiles use the default size.
- Verified three sizes in the same Classic scene and compared each settings
  image before and after restarting. All three matched byte for byte.
- Passed 15 engine surface, 33 rules and 50 desktop tests, make check,
  native-package and 81 asset comparisons. All 548 extracted replay frames
  matched prior gameplay fields. The sight field grew live state by eight
  bytes. The SDL adapter still requires C.

### Custom Hunt assists and ammunition

- Added switches for 30-pixel aim assistance, identification, trajectory
  lines and protected lookalikes. Added four speeds and six reload options.
  Identification uses one marked bird after visual testing showed that
  individual labels overlapped in dense flocks.
- Checked the eligibility gate, assist boundary and identification selection.
  Verified all six reload choices by firing and reloading in the executable.
  Passed 33 rules and 53 desktop tests, make check and native-package.
  All 17 extracted replays matched prior gameplay fields with eight extra
  bytes for Custom settings. All 81 runtime assets matched.
- Custom flock limits and multi-species selection still need work. The
  platform's SDL provider still uses C.

### Custom target selection

- Added a native species picker with regional atlas previews, keyboard and
  pointer controls, an explicit nonempty selection and regional defaults.
  The briefing lists the selected birds. The spawn pool weights only those
  birds as targets and draws ordinary lookalikes from the remaining slots.
- Checked all 2,047 nonempty slot masks against ascending catalog order
  (11,264 rank checks). Visually inspected the picker and full selection
  briefings, then started a hunt in each of the 12 areas.
- Passed 33 rules and 55 desktop tests, make check and native-package.
  All 81 packaged assets matched. All 548 extracted replay frames agreed
  with prior gameplay fields, with eight extra bytes of live state.
  Custom flock capacity and the C adapter remain outstanding.

### Full Custom Hunt capacity

- Expanded the simulation, placement, drawing, audio, dog reactions,
  identification and picking from 18 to 30 slots. Custom controls cycle
  the flock limit from 1 to 30 and difficulty from 1 to 5. The explicit
  speed selection stays independent of arrival frequency.
- The default test budget returned UNKNOWN. Confirmed the expanded suite
  with a larger budget and set TEST_STEPS to five million. All 33 rules
  and 57 desktop tests passed, including selecting and striking slot 30.
- Passed make check and native-package. Verified 81 assets and all 548
  gameplay traces across 17 extracted replays, with retained state now
  8,560 bytes. Counted bird atlas draws through SDL's dummy driver at
  limits 1, 12, 18 and 30. The packaged Snow Goose stress run reached
  30 in a single frame. The SDL provider still requires C.

### Native UTC calendar

- The SDL provider now supplies Unix seconds. The game uses the MNCS
  stdlib calendar for UTC conversion and replay date validation. The
  C11 backend still rejects clock_read with CGC301 and CGC302. The probe
  and remaining provider dependency are recorded in STDLIB-P-007.
- Compared the first and last millisecond of all 2,932,897 supported days
  against the system UTC reference. All matched. All 24 clock corpus
  cases returned expected results and effects. The research-bytecode
  report remains UNKNOWN due to unresolved obligations.
- Passed 60 stdlib integrity tests, 33 game rules and 58 desktop tests,
  make check, native-package, 17 extracted replays and 81 asset checks.
  Simulated leap-day midnight through the packaged live SDL loop and
  verified the Daily briefing date changed. Invalid replay dates failed.

### Regional water rendering

- Ported pond, tide, current and surf reflections to native MNCS using the
  ten wet maps' polygon pairs, painted horizons, light and wind. The two
  dry maps skip these strokes. Reduced motion holds the surface at time zero.
- The renderer uses horizontal runs, a polynomial fade approximation and
  shoreline checks at both endpoints and the midpoint. Fine diagonal slopes
  and exact browser clipping remain visual differences.
- Passed make check and native-package, all 17 extracted replays and image
  comparisons, dummy SDL startup and 81 byte-for-byte asset checks. The
  Classic 800 ms before/after trace was identical, with pixel changes
  confined to rows 430 through 526.

### Campaign water cues

- Replaced the floating water bars with two bank-clipped wakes under
  the scenery. Matched the original radii, intensity, two-second lifetime,
  static reduced-motion pose and faint-stroke threshold. Each chord uses
  four short rectangular runs, so the edges remain slightly stepped.
- Added the Cook Inlet replay after the Mat-Su clear and unlock checks.
  Inspected the channel at 2,070 ms and compared local and extracted
  package frames byte for byte. The motion test also checks fading and expiry.
- Passed make check and native-package, 33 rules and 60 desktop tests,
  18 packaged replays, dummy SDL startup and 81 asset comparisons.

### Native one-shot attack

- Restored the 12 ms linear onset for short effects and calls. The engine
  decodes gain and calculates the shared frame envelope after filtering.
  Loop crossfades continue on the scene clock. Voice replacement still
  clears the selected stream immediately, without the former 18 ms tail.
- Passed all 16 engine surface tests, make check, native-package, 18
  extracted replays, dummy SDL startup and 81 asset comparisons.
- Compared first SDL buffers against the preceding executable in Classic
  and guided replays. All 19 mono and 9 stereo triggers at 32 kHz matched
  the reference ramp within 1e-7 for 384 frames and matched exactly for
  the rest of each captured block.

### Overlapping one-shot releases

- Restored the 18 ms exponential release when a new effect replaces a
  queued voice. MNCS computes the ratio. SDL applies the curve on the
  outgoing logical device independently of the new 12 ms attack.
  The provider caps simultaneous outgoing tails at 32 and falls back
  to immediate replacement on saturation.
- Verified rapid fire, pause and resume with dummy audio at 44.1 kHz
  across 128, 256, 512 and 1024 frame buffers. Compared callback samples
  against the exponential reference within 0.00002 and saw all nine
  callbacks detached per run. Gameplay traces matched across buffer sizes.
- Passed 17 engine surface tests, make check, native-package, 18 packaged
  replays, dummy startup and 81 asset comparisons. The packaged executable
  matched the instrumented test target byte for byte.

### Native profile format policy

- Moved accepted save lengths and output width into desktop.app.profile_words.
  The provider still handles bounded reads, zero extension and atomic file
  replacement. Other consumers can continue using fixed-size settings.
- Added profile format tests and malformed primary and dated file checks
  to make check. Verified the legacy 8-byte and 128-byte upgrade paths.
- Passed 33 rules tests, 61 desktop tests, native-package, 18 packaged
  replays and 81 asset comparisons. Tested 16 lengths each for regular
  and daily saves in the extracted package and compared all inputs after
  read-only replay. All 32 files were unchanged.

### Desktop window and keyboard controls

- F toggles fullscreen, and the live system cursor yields to the reticle
  during hunts. Space starts Classic from the title without firing.
  M retains the title shortcut for Modes and switches master mute on
  other screens. Muting no longer skips the current simulation tick.
- Passed 33 rules tests, 62 desktop tests, make check, native-package,
  18 extracted replays and 81 asset comparisons. Injected live SDL keys
  with dummy video and audio in both executables. Confirmed two fullscreen
  changes, ignored repeat, visible cursor on pause and hidden cursor after
  resume. Physical display transitions remain untested.

### Native Controller Lab

- Restored the controller simulator on the title screen with a landscape
  aim pad, 16-bit coordinate readout, recentering and simulated trigger,
  reload and pause commands. The timer reports elapsed milliseconds since
  the last command. The lab is separate from live scoring and saves.
- Abstract controller input can drive the hunt through the native input
  path. A test covers coordinate clamping, a single shot across press and
  release, reload and pause. No physical BLE or serial transport is claimed.
- Passed 33 rules tests, 63 desktop tests, make check, native-package,
  19 packaged replays and 81 asset comparisons. Compared the lab image
  byte for byte and verified pointer entry, trigger and return to title
  left a fresh scratch profile untouched.

### Native post-hunt results

- Added the original results metrics, end reasons and campaign grades.
  The same six failure flags now drive scoring decisions and readable
  goal feedback. The results screen offers setup, a new Classic seed,
  campaign retry or progression as appropriate. A completed campaign
  no longer advertises another mission.
- The results replay stops on the timeout screen. Checked its render
  and a passed campaign mission, verified Classic setup and next round
  produced different bird positions, and checked retry and advance.
- A cold build passed 33 rules tests, 66 desktop tests, native-package,
  20 extracted replays, SDL startup and 81 asset comparisons. A source
  edit during an earlier build exposed a stale snapshot. The Makefile
  now rejects inputs newer than the compile start marker. Confirmed
  rejection and cleanup in an isolated fixture.

### Alaska Flyways

- Restored the twelve-area campaign selector from the title and briefing
  with C and from campaign results with B. The native grid shows each
  landscape, objectives, access status, current mission and saved grade.
  Locked areas can receive focus without opening a briefing.
- Passed 33 rules tests, 67 desktop tests, make check, native-package,
  21 packaged replays, dummy startup and 81 asset comparisons. The new
  replay follows an actual Mat-Su clear and confirms the saved S grade,
  access to Cook Inlet and rejection of locked Copper River.
- Compared map renders byte for byte. In a separate fully unlocked scratch
  profile, selected every card in the extracted executable and checked all
  twelve briefing names, weather labels and durations against the catalog.
  The profile remained byte-identical.

### Session mode settings

- Restored independent setup memory for the seven editable modes. Reopening
  a preset uses the live UTC date and campaign mask. Backspace and Reset
  defaults affect only the selected mode. Campaign and Daily remain dynamic.
- The seven in-memory choices increase the retained root from 8560 to 9296
  bytes. Verified that only this final field changed in all 577 existing
  replay rows. The on-disk profile stays at 224 bytes.
- Passed 33 rules and 69 desktop tests, make check, native-package,
  22 extracted replays, dummy startup and 81 asset comparisons. The edited
  and revisited Custom Hunt frames matched byte for byte. Both keyboard and
  pointer reset matched a fresh launch and the scratch profile stayed empty.

### Shot notices and scoring by posture

- Restored the authored posture factors from the browser scoring profile,
  including the special upright crane bonus. The renderer uses the actual
  resolved shot award and species for a 700 ms notice. Misses and reload
  outcomes have separate labels. Pausing freezes the notice timer.
- Independently recomputed 12 recorded target awards using observed species,
  pre-strike pose, distance, speed and combo. The resting mallard earns 105
  instead of 131, reducing its result including the accuracy bonus from
  431 to 405. All remaining replay changes are the 40-byte message record.
- Passed 33 rules and 72 desktop tests, make check, native-package, 22
  extracted replays, dummy startup and 81 asset comparisons. Inspected
  the hit notice and matched its local and packaged renders byte for byte.

### Native feather feedback

- Restored nine rotating feathers per strike with a shared 24-particle cap,
  outcome colors and a 650 ms fade on the simulation clock. Reduced motion
  suppresses spawning. Seeded draws leave the flight sequence unchanged.
- Passed make check and native-package, all 22 extracted replays and 81
  byte comparisons. Replay changes contain only the 176 additional bytes
  of retained state. Tested pause, capacity, expiry and slot reuse.
- Compared the Classic mallard hit at 315 ms with reduced motion on and
  off. Both award 105 points. The packaged render matches the local one.

### Camera accessibility

- Added 45 ms world shake on weapon fire. The sight and HUD stay fixed.
  Screen shake defaults on. Reduced motion and reduced flashing each
  suppress it independently. Profile word six stores both new switches
  above the reticle fields, preserving older saves.
- Passed make check, native-package, 22 extracted replays and 81 asset
  comparisons. Reloaded four independent profiles and compared their
  settings renders. The shake-off and reduced-flashing shots match each
  other and differ from default, then match default at 45 ms. Reduced
  motion also kept the sky stationary. All four gameplay traces match.

### Native credits and regulatory notice

- Restored credits and the fictional rules notice together on the title
  screen's I shortcut. The source date comes from regulatory-sources.md.
  The panel references the shipped files because LICENSE contains Apache
  2.0 while the project README and audio notes mention MIT. No licensing
  terms were changed.
- Passed make check, native-package, 22 extracted replays and 81 asset
  comparisons. Keyboard and pointer produced identical packaged renders.
  Checked the complete panel and compared all four packaged documents
  against the working tree. Tested both return paths and idle clicks.

### Title and settings keyboard focus

- Added Tab and vertical navigation with a white underline. Enter and
  Space activate buttons. Horizontal arrows adjust sliders using the
  same hit regions and rounding as pointer input. No SDL changes needed.
- Passed make check, native-package, 22 extracted replays and 81 asset
  comparisons. Exercised all eight title destinations and 22 settings
  controls in the package. After clearing focus the keyboard and pointer
  settings renders matched byte for byte. Inspected the contrast focus.

### Keyboard access through setup and replay

- Extended visible focus to mode cards, editable briefing controls, the
  regional target list, pause and available result actions. Focus wraps
  in both directions and stays on a setting after activation.
- Passed make check, native-package, 22 extracted replays and 81 asset
  comparisons. All nine keyboard-selected briefing images matched their
  digit shortcuts. Checked every briefing's wrap and return, the target
  picker, campaign map link, both pause actions, all Classic result
  actions, all eight title destinations and 22 settings controls.

### Regional mist and drifting particles

- Restored five haze patches per habitat and regional wind particles from
  c6ff4d7. Six nested translucent ellipses approximate the gradient.
  Background look lag is still absent. Motion freezes with reduced motion.
- Passed make check, native-package, all 22 packaged replays and 81 asset
  comparisons. Compared twelve regions against de3c30a with identical
  gameplay traces. Inspected the Yukon-Kuskokwim scene and its difference
  image. Between 800 and 3800 ms the effect mask changed at 15,638 pixels
  normally and zero with reduced motion. One 601-frame software replay
  took 3.27 seconds versus 3.13 seconds previously.
