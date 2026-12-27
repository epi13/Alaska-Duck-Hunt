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
export MNCS_LANGUAGE=../mncs-language/target/release/mncs
npm run compile:mncs
"$MNCS_LANGUAGE" test mncs/tests.mncs --library mncs \
  --library ../mncs-engine/language/mncs --library ../mncs-stdlib/library \
  --library ../mncs-test/native --format text
npm run check
```

The compile script stages only the imported source files in a temporary
module tree, validates the WebAssembly bytes and digest, and derives the
browser signatures from the compiler contracts. The generated source
hashes cover both the game and its library inputs. After rebuilding,
review the generated diff together with the MNCS source changes.

## Ownership

- `hunt.core` handles seeded generation primitives, launch, flight,
  altitude correction and score multipliers.
- `hunt.birds` owns state transitions, placement, flush eligibility and targeting.
  State and event order are part of the browser ABI. The fixture from
  7a0b0d6 exercises both reveal policies for every state and event pair.
- `hunt.rules` evaluates round requirements, campaign grades and unlocks, weapon
  actions, shot percentages and the husky's flush motion.
- `hunt.cover` owns encounter timing, readiness, visibility, group size and site weights.
- `hunt.session` applies shots, reloads and end bonuses to immutable
  round records. The adapter copies values through compiled accessors
  before resetting the WebAssembly arena. Never retain a record address
  across calls or reset the arena while another record is being read.
- The browser supplies binary64 sine and cosine. The compiler retains
  runtime guards for finite arithmetic. The adapter handles the dog
  system's uninitialized timestamp before calling MNCS.
- Phaser draws the game and dispatches input, animation and audio.
  TypeScript still coordinates spawning, habitat and campaign sequences,
  scene updates, menus, persistence, and content. This is a staged port.
