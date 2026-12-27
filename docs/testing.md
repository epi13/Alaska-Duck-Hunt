# Native verification

Run `make check` with the sibling dependencies described in
[the build guide](mncs.md). Set BUILD to a new directory for a cold build.

- `make verify-inputs` checks the media inventory, SHA-256 values, resource
  IDs, referenced paths, audio master and runtime provenance, and agreement
  between the declared Ogg catalog and the native resources. This is the
  hosted CI job. It does not claim that a private compiler was run there.
- `make test` runs both MNCS suites. Inspect tests.log and desktop-tests.log
  in the build directory for the individual selected cases. The rules
  suite checks all 690 state/event/reveal combinations from the original
  transition corpus.
  The desktop suite fills all 30 bird slots and checks that a hit on
  the last slot leaves earlier rows untouched. TEST_STEPS sets the MNCS
  runner budget for the expanded simulation.
- `make native-check` runs the compiled game through SDL. Classic covers
  scoring, reload, pause, timeout and restart. Modes exercises every preset.
  Results stops at the Classic timeout to render the score and unmet goals.
  Guided checks a hidden shot, a paused encounter, a flush and a repeat shot.
  Guide visits all sixteen species and checks labels and atlas IDs. Keyboard
  moves the reticle diagonally, releases both keys and fires with Space.
  Presets compares the Custom Hunt briefing before and after visiting
  another mode, including target selection, speed, ammunition and capacity.
  Controller checks the simulator’s normalized coordinates, translated
  actions, recentering and elapsed time. The controller_packets MNCS test
  sends abstract commands through hunt input and checks trigger release.
  Settings, restored, records and history share a fresh scratch profile
  and compare both state traces and final pixels across processes. A second
  profile verifies migration from the original eight-byte checkpoint.
  Mission and journal migrate a 128-byte profile, preserving settings and
  recording a C without unlocking Cook Inlet. Clear and unlocked replace
  that grade with an S, then reload and compare the journal pixels.
  Daily, today and retry compare the reloaded briefing against the original
  pixels and verify that a zero-point attempt replaces the latest result
  without lowering the all-time best. Replays start on 20000101.
  Rollover changes the UTC date during briefing and mid-hunt, then
  revisits two dates to check independent attempts and the all-time best.
- `make native-package` verifies inputs and replays before creating a fresh
  Linux archive. Extract it outside the checkout and launch the executable
  from another directory to check resource discovery.

The headless checks do not establish physical audio quality, pointer feel,
frame pacing or complete parity with the earlier game. Inspect art at
1280 by 720 and test real audio and controls on the target system.
The reference branch retains the original browser checks and the historical
transition fixture is preserved in native/transitions.json.
