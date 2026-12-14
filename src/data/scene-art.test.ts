import { describe, expect, it } from 'vitest';
import { locations } from './content';
import { habitatAtlasPaths, habitatFrame, sceneArt } from './scene-art';
import { scenePropLayouts } from './scene-props';

describe('scene art manifest', () => {
  it('covers every location exactly once', () => {
    expect(sceneArt.map((entry) => entry.locationId)).toEqual(locations.map((entry) => entry.id));
    expect(new Set(sceneArt.map((entry) => entry.background)).size).toBe(locations.length);
  });

  it('isolates source rows and keeps the snow-covered perch clear of the previous row', () => {
    for (const { placements } of scenePropLayouts) {
      for (const { atlas, frame } of placements) {
        const bounds = habitatFrame(atlas, frame);
        expect(bounds.x).toBeGreaterThanOrEqual(0);
        expect(bounds.y).toBeGreaterThanOrEqual(0);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(1024);
        expect(bounds.y + bounds.height).toBeLessThanOrEqual(1024);
      }
    }
    const trunk = habitatFrame('winter-willow', 10);
    expect(trunk.y).toBeGreaterThanOrEqual(558);
    expect(trunk.x).toBeLessThanOrEqual(423);
    expect(trunk.x + trunk.width).toBeGreaterThanOrEqual(588);
    expect(trunk.x + trunk.width).toBeLessThan(633);
  });

  it('keeps placement authority in the per-location prop layouts', () => {
    expect(scenePropLayouts.map(({ locationId }) => locationId)).toEqual(locations.map(({ id }) => id));
    expect(Object.values(habitatAtlasPaths).every((path) => path.endsWith('.png'))).toBe(true);
    expect(sceneArt.every((entry) => !('midground' in entry) && !('foreground' in entry))).toBe(true);
  });
});
