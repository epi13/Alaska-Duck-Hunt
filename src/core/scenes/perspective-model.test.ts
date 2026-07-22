import { describe, expect, it } from 'vitest';
import { evaluatePerspective, smoothPerspectiveDepth, type PerspectiveRegion } from './perspective-model';

const region: PerspectiveRegion = { id: 'alpine-slope', depth: [.2, .94], displayDepth: 52, objectScale: [.58, 1.12] };

describe('PerspectiveModel', () => {
  it('interpolates authored depth into coherent scale, z-order, hitbox, shadow, movement, and audio values', () => {
    const rear = evaluatePerspective({ locationId: 'alpine', region, normalizedPosition: { x: .2, y: .82 }, normalizedDepth: .2, objectType: 'bird', objectBaseScale: .72, stateScaleModifier: 1 });
    const near = evaluatePerspective({ locationId: 'alpine', region, normalizedPosition: { x: .8, y: .52 }, normalizedDepth: .9, objectType: 'bird', objectBaseScale: .72, stateScaleModifier: 1 });
    expect(near.renderedScale).toBeGreaterThan(rear.renderedScale);
    expect(near.displayDepth).toBeGreaterThan(rear.displayDepth);
    expect(near.effectiveHitboxScale).toBe(near.renderedScale);
    expect(near.shadowScale).toBeCloseTo(near.renderedScale * .86);
    expect(near.movementSpeedPresentationFactor).toBeGreaterThan(rear.movementSpeedPresentationFactor);
    expect(near.audioDistance).toBeLessThan(rear.audioDistance);
  });

  it('preserves biological and state scale exactly once', () => {
    const standard = evaluatePerspective({ locationId: 'matsu', region, normalizedPosition: { x: .5, y: .5 }, normalizedDepth: .5, objectType: 'bird', objectBaseScale: .8, stateScaleModifier: 1 });
    const upright = evaluatePerspective({ locationId: 'matsu', region, normalizedPosition: { x: .5, y: .5 }, normalizedDepth: .5, objectType: 'bird', objectBaseScale: .8, stateScaleModifier: 1.06 });
    expect(upright.renderedScale / standard.renderedScale).toBeCloseTo(1.06);
  });

  it('smooths depth transitions without overshoot and is viewport-independent', () => {
    const first = smoothPerspectiveDepth(.2, .9, 16);
    const second = smoothPerspectiveDepth(first, .9, 16);
    expect(first).toBeGreaterThan(.2);
    expect(second).toBeGreaterThan(first);
    expect(second).toBeLessThan(.9);
    expect(smoothPerspectiveDepth(.6, .6, 16)).toBe(.6);
  });

  it('rejects invalid model inputs', () => {
    expect(() => evaluatePerspective({ locationId: '', region, normalizedPosition: { x: .5, y: .5 }, normalizedDepth: .5, objectType: 'dog', objectBaseScale: 1, stateScaleModifier: 1 })).toThrow(/location id/);
    expect(() => evaluatePerspective({ locationId: 'river', region, normalizedPosition: { x: .5, y: .5 }, normalizedDepth: .5, objectType: 'dog', objectBaseScale: 0, stateScaleModifier: 1 })).toThrow(/positive/);
  });
});
