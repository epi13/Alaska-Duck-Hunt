# Perspective model

`src/core/scenes/perspective-model.ts` is the single pure perspective calculation for animals. It accepts the location id, an authored scene region or dog path, normalized map position and depth, object type, biological/base scale, and a state-specific modifier. It returns scene-relative rendered scale, continuous display depth, movement presentation speed, future audio distance, effective hitbox scale, and shadow/contact-effect scale.

The model does not infer distance from global screen Y. Bird regions use their authored `depth` and `objectScale` ranges; a point is interpolated within the local geometry bounds. Dog paths store `{ x, y, depth }` at every control point, allowing a trail to move behind a high ledge and back into foreground cover even when screen Y changes little. The Phaser adapters multiply the scene-relative result by the current background-cover transform exactly once.

## Bird scale composition

Bird scale is composed as:

`biological base scale × state scale modifier × authored perspective multiplier × viewport cover scale`

`BirdSpriteDefinition.baseScale` preserves species size differences. Each `BirdStateVisual.scaleModifier` describes only a pose change, such as the crane's upright ground silhouette. The old distant and returning reductions were removed from the sprite manifest; those states now move into explicit rear depth lanes, avoiding a second distance reduction.

Surface motion, state changes, takeoff lanes, descent, landing targets, returning, and responsive resize all reevaluate perspective. Depth changes use exponential smoothing. Contact origins remain fixed to feet, belly, waterline, branch grip, or concealed baseline while the sprite scales around that point. Hit tests use the model's effective hitbox scale, so a distant bird's target ellipse shrinks with its rendered body.

## Dog paths and disturbance

Every `DogPatrolPath.points` entry includes normalized `depth`; the path also declares its depth and object-scale ranges. `DogFlushSystem` interpolates path position and depth by segment length, uses perspective depth for scale and z-order, and applies the movement factor to animation cadence. The dog's bottom-center contact remains exactly on the mapped path.

Disturbance distance is measured in the scene map's 1280×720 source coordinate space, independent of rendered dog scale or viewport size. A smaller rear dog therefore does not receive an accidentally smaller gameplay radius.

## Environmental ordering and telemetry

Actor/prop front-versus-behind resolution compares actor map depth with each prop's authored `perspectiveDepth`. Gameplay-cover and foreground layers still override animal z-order when the map says an actor is behind them. This keeps rear animals behind nearer reeds even on non-horizontal terrain.

With development query parameters, `debugBirdDepth=far|near` and `debugDogDepth=far|near` select deterministic comparison lanes. The existing `debugSceneMap=1` overlay labels region and patrol depth ranges. DOM telemetry exposes map depth, base scale, perspective multiplier, final viewport scale, display depth, transformed hitbox dimensions, movement factor, audio distance, shadow scale, and contact error for both birds and the dog.

When authoring a new region or patrol:

1. Set a normalized far-to-near `depth` range and a matching `objectScale` range.
2. For dog paths, assign a normalized depth to every control point; do not copy screen Y unless it accurately represents visual distance.
3. Keep adjoining depth samples close enough for a smooth segment interpolation.
4. Verify map and prop compatibility with `npm run validate:assets`.
5. Compare near/far debug captures and resize once before committing.
