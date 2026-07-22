import { describe, expect, it } from 'vitest';
import { locations } from '../../data/content';
import { isTargetableState } from '../birds/bird-behavior';
import { sceneMapByLocation } from '../../data/scene-maps';
import { environmentalPropDefinitionById, environmentalPropDefinitions, scenePropLayouts } from '../../data/scene-props';
import {
  environmentalMotionAt,
  propIsWithinVisibleBounds,
  propContainsPoint,
  resolveActorPropDepth,
  scenePropDisplayDepth,
  validateScenePropLayout,
  type ScenePropLayout,
  type ScenePropPlacement,
} from './scene-props';

describe('authored scene prop layouts', () => {
  it('validates every placement against its authored semantic map region', () => {
    expect(scenePropLayouts.map(({ locationId }) => locationId)).toEqual(locations.map(({ id }) => id));
    for (const layout of scenePropLayouts) {
      const map = sceneMapByLocation.get(layout.locationId)!;
      expect(validateScenePropLayout(layout, map, environmentalPropDefinitionById).filter(({ valid }) => !valid), layout.locationId).toEqual([]);
      expect(layout.placements.length, layout.locationId).toBeGreaterThanOrEqual(8);
      expect(layout.placements.some(({ layer }) => layer === 'background-detail')).toBe(true);
      expect(layout.placements.some(({ layer }) => layer === 'gameplay-cover')).toBe(true);
      expect(layout.placements.some(({ layer }) => layer === 'foreground')).toBe(true);
    }
  });

  it('loads every authored asset through a licensed semantic definition', () => {
    expect(environmentalPropDefinitions.length).toBeGreaterThan(60);
    expect(environmentalPropDefinitions.map(({ semanticType }) => semanticType)).toEqual(expect.arrayContaining([
      'marsh-reed-cluster', 'sedge-grass', 'willow-shrub', 'spruce-branch', 'fallen-log', 'driftwood',
      'mudflat-debris', 'coastal-rock', 'alpine-rock', 'snow-covered-willow', 'open-water-ripple',
      'shoreline-ripple', 'grass-movement', 'fog-strip', 'rain-streak', 'blowing-snow',
    ]));
    for (const layout of scenePropLayouts) for (const placement of layout.placements) {
      const definition = environmentalPropDefinitionById.get(placement.definitionId);
      expect(definition?.semanticType).toBe(placement.semanticType);
      expect(definition?.sourceReference).toBeTruthy();
      expect(definition?.license).toBeTruthy();
    }
  });

  it('gives repeated vegetation independent deterministic phases', () => {
    const first = environmentalMotionAt('reed-sway', 'strong', .2, 1_500, false);
    const same = environmentalMotionAt('reed-sway', 'strong', .2, 1_500, false);
    const other = environmentalMotionAt('reed-sway', 'strong', 2.4, 1_500, false);
    expect(first).toEqual(same);
    expect(other.angle).not.toBeCloseTo(first.angle);
  });

  it('substitutes minimal motion and supports normalized culling', () => {
    const full = environmentalMotionAt('grass-sway', 'strong', .8, 2_000, false);
    const reduced = environmentalMotionAt('grass-sway', 'strong', .8, 2_000, true);
    expect(Math.abs(reduced.angle)).toBeLessThan(Math.abs(full.angle));
    expect(propIsWithinVisibleBounds({ x: .5, y: .8 }, { minX: .2, maxX: .8, minY: .1, maxY: .9 })).toBe(true);
    expect(propIsWithinVisibleBounds({ x: .02, y: .8 }, { minX: .3, maxX: .8, minY: .1, maxY: .9 }, .05)).toBe(false);
  });

  it('uses a visibly distinct stable composition signature for all twelve locations', () => {
    const signatures = scenePropLayouts.map((layout) => JSON.stringify(layout.placements.map(({ atlas, frame, anchor, layer, surfaceRegionId }) => ({ atlas, frame, anchor, layer, surfaceRegionId }))));
    expect(new Set(signatures).size).toBe(locations.length);
  });

  it('places occlusion around anchors and resolves actors behind or in front spatially', () => {
    const placement = scenePropLayouts[2]!.placements.find(({ id }) => id === 'copper-sedge-screen')!;
    expect(propContainsPoint(placement, placement.anchor)).toBe(true);
    const behind = resolveActorPropDepth([placement], { x: placement.anchor.x, y: placement.anchor.y - .02 }, 42, 'bird');
    expect(behind.relation).toBe('behind');
    expect(behind.depth).toBeLessThan(scenePropDisplayDepth(placement));
    expect(behind.occlusion).toBe(placement.occlusionStrength);
    expect(isTargetableState('resting', behind.occlusion)).toBe(false);
    const front = resolveActorPropDepth([placement], { x: placement.anchor.x, y: placement.anchor.y + .005 }, 42, 'dog');
    expect(front.relation).toBe('front');
    expect(front.depth).toBeGreaterThan(scenePropDisplayDepth(placement));
  });

  it('rejects an incompatible floating plant placement', () => {
    const source = scenePropLayouts[2]!.placements[0]!;
    const invalid: ScenePropPlacement = { ...source, id: 'copper-invalid-reed', type: 'reed', surfaceRegionId: 'copper-main-channel', anchor: { x: .2, y: .65 } };
    const layout: ScenePropLayout = { locationId: 'copper', placements: [invalid] };
    const validation = validateScenePropLayout(layout, sceneMapByLocation.get('copper')!)[0]!;
    expect(validation.valid).toBe(false);
    expect(validation.errors.join(' ')).toContain('incompatible with openWater');
  });
});
