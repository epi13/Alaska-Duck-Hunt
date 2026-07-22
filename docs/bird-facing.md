# Velocity-aware bird facing

Verified against the production atlases: 2026-07-22

`BirdSpriteDefinition.canonicalFacing` records the direction drawn in the source atlas. It is visual metadata only: deterministic plans and flight paths are not changed to influence orientation.

| Canonical left | Canonical right |
| --- | --- |
| Brant, Grouse, Harlequin, Northern Pintail, Snow Goose, Green-winged Teal, American Wigeon | Canada Goose, Sandhill Crane, Common Eider, Common Goldeneye, Greater Scaup, Greater White-fronted Goose, Mallard, Willow Ptarmigan, Spectacled Eider |

The audit corrected two old assumptions: Canada Goose is right-facing and Grouse is left-facing. Both variants of every species use the same direction. Existing banking poses are horizontally reversible side views; crane and upland atlases fall back to their ordinary flight pose where they do not contain a named banking frame. No current atlas requires a direction-specific bank alias.

## Runtime model

`src/core/birds/bird-facing.ts` owns the pure hysteresis model. `BirdEntity` measures actual horizontal displacement each update and converts it to pixels per second. Walking, foraging, swimming, diving, takeoff, flight, darting, banking, local relocation, circling return, descent, landing, and settled movement may update facing.

- Speeds at or below 6 px/s retain the previous facing through a turn apex.
- A reversal must exceed 14 px/s and remain meaningful for 70 ms before it flips.
- Static/non-locomotion poses retain the last readable facing.
- `flipX` is derived from current facing versus the atlas's canonical facing.
- Landing uses approach velocity, then retains that orientation at zero velocity until meaningful movement resumes.

The model never modifies position, velocity, flight profile, timing, RNG state, dog orientation, hit detection, or contact anchoring. Development telemetry on `#aim-layer` exposes `data-bird-actual-vx`, `data-bird-facing`, `data-bird-flip-x`, `data-bird-canonical-facing`, and `data-bird-flight-profile`.

When adding an atlas, inspect both variants and representative resting, walking/swimming, takeoff, flight, banking, landing, crane, and upland frames. Record the illustrated direction in `canonicalFacing`. If a future atlas has separate non-mirrorable left/right bank artwork, add explicit direction-specific frame aliases rather than pretending that a same-direction pose can be mirrored safely.
