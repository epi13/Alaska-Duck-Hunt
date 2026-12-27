# Native desktop architecture

The MNCS entry point is `desktop.app`. Its immutable root owns the menu,
briefing, hunt, suspended round, results, campaign mask and mixer settings.
The platform supplies a seed, UTC day, checkpoint, elapsed milliseconds
and input events. It does not select targets or evaluate a shot.

- `mncs/hunt` contains the deterministic rules, scoring, movement, cover,
  patrol and selection kernels. Some advanced bird kernels still await
  integration into the desktop simulation.
- `mncs/desktop` contains the application loop, display list, mixer, presets,
  habitat geometry and ordered regional art. `native/resources.txt` maps
  integer identifiers to original art, audio and labels.
- The engine supplies motion, picking and indexed surface commands. It also
  updates filter history and mixes stereo samples for spatial cues. The
  standard library supplies the Mulberry32 transform.
- The release compiler lowers MNCS to C11. Make verifies the emitted source
  digest and projects the record layout from the backend contract. The
  sibling SDL3 provider is a handwritten platform dependency. It presents
  the display list, streams sound, persists a checkpoint and relocates
  reachable records between ticks. A fully MNCS platform is still pending.

Replay uses the same executable and provider with dummy SDL drivers. A
separate reference checkout at commit 1300973 retains the browser adapter,
asset generators and historical parity tests. It is never a build input.
