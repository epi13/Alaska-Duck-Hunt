# Bird atlas isolation

The packing tools and browser tests described below are preserved at
revision c6ff4d7. Native rendering uses the checked-in atlas files and
mncs/desktop/atlas.mncs for anchor compensation. Asset generation is
independent of the native build.

All 16 runtime bird atlases are built from the original project-owned keyed art. The old logical grid rectangles are still the contract for Phaser and the CSS previews, but they are now destinations, not an assumption about where the pose ends in the source art.

The packer claims a unique connected silhouette by its main in-cell footprint and copies the entire component, including any genuine wing tip beyond an old row. It must fit with a transparent two-pixel gutter on all four sides, or the build rejects the source for review. Detached source fragments, including neighboring wings, feet, and extraneous feather flecks, are not drawn over the bird. No selected pixels are resized or recolored by this pass.

Some intact silhouettes need to move within their assigned tile. Each atlas frame records that art-only displacement; the Phaser sprite reverses it at render time, including when mirrored. Terrain placement, scale, aim center, and hit dimensions keep their original coordinates. Menu strips undo the displacement as well. The 128px cells and the crane's 192px cells, posture names, biological variants, and bounded two-treatment art budget are unchanged.

Representative example: the brown pintail's upstroke included a loose feather mass under the lower border and lost the real wing tip at the upper border. Repacking restores the wing tip and excludes the separate mass. At the whole-atlas level, the isolated build restores 14,062 authored pixels which the nominal pose crops cut off. All 2,867,610 retained RGBA pixels exactly match the prior art when mapped back to source coordinates. Atlas PNGs total 8,443,267 bytes versus 9,467,824 before.

The pixel tests read all 1,024 released named crops without ImageMagick. They require one connected silhouette, an empty perimeter, an unchanged grid size and complete preview strips. A synthetic overlapping-row case and a mirrored origin invariant exercise the failure directly. To regenerate, run the existing bird packer and optionally set BIRD_PACK_WORK_DIR to a scratch directory; do not commit intermediate chroma-key outputs.

## Individual flight in the game

The existing biological art and atlas treatments retain their identity. Each bird seed
now also selects a narrow, neutral feather value (in WebGL), wing rate, takeoff curve,
and powered-flight and glide lengths. Those values persist through alert, launch,
landings, and returns; they don't draw from the encounter generator. The schedules are
arcade animation cues, not timings measured in the wild. The fast wingbeats of teal,
more deliberate marine runs, broad goose/crane glides, and short upland flushes can
read differently without changing the species roster, exposure rules, or target values.

A powered burst switches to a bank during a pronounced dart or an inward return turn,
and to a glide only while altitude allows it. A short minimum dwell prevents animation
restarts near a boundary. Mirroring still follows the actual velocity and a small pitch,
never a vertical flip. Browser reduced motion uses steady poses. A bird reacts to the
side where a ground disturbance originated, unless its preferred exit would take it
straight off the near edge. Flockmates carry the alarm direction; water
vignettes and genuinely centered cues keep their previously planned bearing.
