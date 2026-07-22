import type { NormalizedPoint } from './scene-map';

export type PerspectiveObjectType = 'bird' | 'dog' | 'environment';

export interface PerspectiveRegion {
  readonly id: string;
  readonly depth: readonly [number, number];
  readonly displayDepth: number;
  readonly objectScale: readonly [number, number];
}

export interface PerspectiveInput {
  readonly locationId: string;
  readonly region: PerspectiveRegion;
  readonly normalizedPosition: NormalizedPoint;
  readonly normalizedDepth: number;
  readonly objectType: PerspectiveObjectType;
  readonly objectBaseScale: number;
  readonly stateScaleModifier: number;
}

export interface PerspectiveResult {
  readonly mapDepth: number;
  readonly baseScale: number;
  readonly stateScaleModifier: number;
  readonly perspectiveMultiplier: number;
  readonly renderedScale: number;
  readonly displayDepth: number;
  readonly movementSpeedPresentationFactor: number;
  readonly audioDistance: number;
  readonly effectiveHitboxScale: number;
  readonly shadowScale: number;
}

/** Pure scene-relative perspective. Viewport cover scaling is applied by the renderer afterward. */
export function evaluatePerspective(input: PerspectiveInput): PerspectiveResult {
  if (!input.locationId.trim()) throw new RangeError('Perspective location id must not be empty.');
  if (!input.region.id.trim()) throw new RangeError('Perspective region id must not be empty.');
  if (input.objectBaseScale <= 0 || input.stateScaleModifier <= 0) throw new RangeError('Perspective scales must be positive.');
  if (![input.normalizedPosition.x, input.normalizedPosition.y, input.normalizedDepth].every(Number.isFinite)) {
    throw new RangeError('Perspective coordinates and depth must be finite.');
  }
  const mapDepth = clamp01(input.normalizedDepth);
  const perspectiveMultiplier = interpolate(input.region.objectScale, mapDepth);
  const renderedScale = input.objectBaseScale * input.stateScaleModifier * perspectiveMultiplier;
  const displayDepth = input.region.displayDepth + (mapDepth - .5) * 2;
  const movementSpeedPresentationFactor = .82 + mapDepth * .28;
  const audioDistance = 1 - mapDepth;
  const effectiveHitboxScale = renderedScale;
  const shadowScale = renderedScale * (input.objectType === 'dog' ? 1.05 : input.objectType === 'bird' ? .86 : 1);
  return {
    mapDepth,
    baseScale: input.objectBaseScale,
    stateScaleModifier: input.stateScaleModifier,
    perspectiveMultiplier,
    renderedScale,
    displayDepth,
    movementSpeedPresentationFactor,
    audioDistance,
    effectiveHitboxScale,
    shadowScale,
  };
}

export function smoothPerspectiveDepth(current: number, target: number, deltaMs: number, responseMs = 240) {
  if (deltaMs <= 0) return clamp01(current);
  const blend = 1 - Math.exp(-deltaMs / Math.max(1, responseMs));
  return clamp01(current + (clamp01(target) - current) * blend);
}

function interpolate(range: readonly [number, number], factor: number) {
  return range[0] + (range[1] - range[0]) * factor;
}

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}
