# Scene-map prop placement

`src/data/scene-props.ts` is the authoritative environmental-prop layout for all twelve locations. It replaces the shared coordinate arrays formerly stored in `SceneArt`. Every placement is stable authored data tied to one region from `src/data/scene-maps.ts`; props are never randomly relocated on load.

Pure types, validation, deterministic motion sampling, culling decisions, occlusion geometry, and actor-depth resolution live in `src/core/scenes/scene-props.ts`. `src/game/systems/EnvironmentalPropSystem.ts` is the Phaser presentation adapter. `HuntScene` creates the background and scene-map adapter, but does not own prop placement, animation, or depth rules.

## Placement format

Each `ScenePropPlacement` contains:

- A unique, location-prefixed `id`, regional `atlas`, and frame number from 0–15.
- A `definitionId` linked to the checked-in `environmentalPropDefinitions` manifest, plus an explicit regional `semanticType`: marsh reed cluster, sedge grass, willow shrub, spruce branch, fallen log, driftwood, mudflat debris, coastal/alpine rock, snow-covered willow/rock, shoreline ripple, grass movement, lichen, rainforest fern, alpine wildflower, or coastal kelp.
- A subtle animation profile (`static`, reed/sedge/grass sway, slow branch drift, water ripple, fog drift, or snow drift). The placement wind response changes amplitude without changing its contact anchor or hit/occlusion geometry.
- A normalized source-image `anchor` and exact `surfaceRegionId` from that location’s semantic scene map.
- A `layer`: `background-detail`, `midground`, `gameplay-cover`, or `foreground`.
- Normalized `perspectiveDepth`, `baseScale`, sprite `origin`, and optional restrained rotation, flip, or vertical aspect scale.
- Normalized occlusion bounds or polygon plus `occlusionStrength`.
- A wind profile (`none`, `light`, `moderate`, or `strong`). Each placement receives a stable phase from the location and placement id, so repeated plants do not move in lockstep and reloads with the same content remain deterministic.
- Allowed bird relationships (`behind`, `beside`, or `on`) and a dog pass rule (`behind`, `front`, `both`, or `blocked`).

The regional atlas frames use row-major numbering. Frames 0–11 contain plant, shrub, rock, moss, wood, or snow cutouts; frames 12–15 contain low water/shore edges. The semantic `type` is explicit because frame imagery differs between regional atlases.

## Validation and authoring

1. Inspect the production 1280×720 plate and its semantic map together.
2. Pick the exact mapped region that can support the prop. Reeds belong to marsh, shallow-water edge, river edge, or wet grass; rocks belong to mapped shore or exposed ground; wood belongs to forest floor, shore, river edge, rocky ground, or a mapped branch; snow props require snow ground.
3. Set the anchor in normalized plate coordinates. Polygon anchors must be inside the region. Narrow path anchors must be on the mapped path within a small tracing tolerance.
4. Choose perspective depth and scale based on the source image. Keep target corridors open and use small occlusion bounds around only the opaque portion of the sprite.
5. Use `gameplay-cover` for partial reeds, grass, edges, rocks, and logs that can sit between an actor and the camera. Opaque cover at or above the targetability threshold prevents a fully hidden bird from remaining targetable; partial cover retains the bird’s actual state hitbox and combines environmental occlusion with the state’s own occlusion value.
6. Use `foreground` sparingly near the lower edge. HUD and menus are accessible DOM layers above the Phaser canvas, so scene props cannot cover them.
7. Run `npm test`, `npm run validate:assets`, and `npm run test:e2e`. Validation rejects missing regions, incompatible prop/surface pairs, out-of-region anchors, invalid frames, excessive rotation, malformed occlusion geometry, duplicate ids, and incomplete location coverage.

Each manifest definition also records its render kind, compatible semantic surfaces, visual-reference record, and license. New reference imagery must be added to `docs/regional-habitat-art.md` with its source and license before its definition is accepted. This change introduces no third-party visual asset: the eight existing project-authored, CC0 regional atlases remain authoritative, while fog, rain, and blowing snow use small code-authored Phaser shapes rather than mislabeling an atlas frame.

## Runtime and animation

`EnvironmentalPropSystem.preload()` loads the regional atlases, resolves each placement through the semantic manifest, validates it against the active map, instantiates it, and applies the pure perspective model. Resize always recomputes the world anchor and viewport scale from the unchanged normalized placement. The update loop applies only visual transform deltas around that anchor; actor hit testing and occlusion continue to use the stable authored polygon.

Reeds and sedges have small wind-driven sway, branches use a slower/lower-amplitude drift, and shoreline details pulse along mapped water edges. Fog drifts at background depth, rain falls in a mapped midground rainforest region, and snow particles move only over authored snow regions. Stable hash-derived phases prevent synchronized loops. Reduced-motion mode uses eight percent of normal amplitude, including when the operating system preference requests reduced motion. Props outside the normalized camera bounds plus a small safety margin are inactive and invisible until resize/crop makes them relevant. Scene shutdown explicitly destroys every prop and unregisters its lifecycle listener.

All habitat PNGs are under `public/assets/habitat/regions`; Vite PWA precaching already includes `png` and therefore caches every manifest-referenced environmental texture for offline play. Asset validation verifies the manifest references, semantic compatibility, sources/licenses, atlas dimensions, and complete location coverage.

## Depth and resize behavior

Depth ranges are derived from layer plus perspective: background details 12–22, midground 36–49, gameplay cover 50–66, and foreground 70–84. This leaves distant birds above background details, grounded actors among midground/gameplay cover, and effects above foreground props. Surface-bound birds and the dog compare their normalized point with nearby prop occlusion geometry. Actors above a prop anchor pass behind it; actors below it may pass in front when the placement allows both. Airborne birds retain their flight depth.

`EnvironmentalPropSystem.resize()` converts every unchanged normalized anchor through the same cover transform used by the scene plate and semantic map, then applies the region's authored perspective range. Props remain connected to their mapped surface under desktop, tablet, and mobile crops.

Append `?debugSceneMap=1` during development. The overlay adds cyan prop anchors and bounds, placement id, semantic type, mapped region, wind/animation profile, layer, display depth, occlusion polygons, actor/prop depth relationships, and red diagnostics for invalid placements to the existing surface/path display. Browser telemetry exposes the representative prop type/region/world point plus visible and culled counts.
