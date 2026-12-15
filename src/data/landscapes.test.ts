import { describe, expect, it } from 'vitest';
import { CAMPAIGN_LOCATION_IDS } from '../core/campaign/campaign-progression';
import { campaignHabitats } from './campaign-habitats';
import { landscapes } from './landscapes';
import { habitatFrame } from './scene-art';
import { sceneMapByLocation } from './scene-maps';
import { scenePropLayoutByLocation } from './scene-props';

describe('plate perspective and decorative planes', () => {
  it.each(CAMPAIGN_LOCATION_IDS)('%s preserves the dog corridor and water plane', (id) => {
    const { rows, horizon, pool } = landscapes[id];
    const map = sceneMapByLocation.get(id)!;
    const [width, height] = map.sourceSize;
    expect([width, height]).toEqual([1280, 720]);
    let previous: readonly [number, number] = [0, 0];
    for (const mark of rows) {
      expect(mark[0]).toBeGreaterThan(previous[0]);
      expect(mark[1]).toBeGreaterThan(previous[1]);
      previous = mark;
    }
    expect(previous[0]).toEqual(previous[1]);
    for (const path of map.dogPatrolPaths)
      for (const { y } of path.points) expect(y * height).toBeGreaterThan(previous[1]);
    for (const region of map.regions) {
      if (region.surface !== 'openWater' && region.surface !== 'shallowWater') continue;
      for (const { y } of region.geometry.points) expect(y * height).toBeGreaterThan(horizon);
    }
    if (pool) {
      const [cx, cy, rx, ry] = pool;
      const cue = campaignHabitats[id].covers.find(({ cue }) => cue === 'water')!;
      const dx = (cue.point.x * width - cx) / rx;
      const dy = (cue.point.y * height - cy) / ry;
      expect(Math.hypot(dx, dy)).toBeLessThan(0.76);
    }
  });

  it.each(CAMPAIGN_LOCATION_IDS)('%s frames the action without clipping near plants', (id) => {
    const { understory, apron } = landscapes[id];
    const atlas = scenePropLayoutByLocation.get(id)!.placements[0]!.atlas;
    expect(understory.length).toBeGreaterThan(0);
    expect(apron.length).toBeGreaterThan(0);
    for (const [frame] of [...understory, ...apron]) {
      // The last row is a set of water swatches, not plants.
      expect(frame).toBeLessThan(12);
      const rect = habitatFrame(atlas, frame);
      expect(rect.width).toBeGreaterThan(0);
      expect(rect.height).toBeGreaterThan(0);
    }
    for (const [, x, foot, h] of apron) {
      expect(foot).toBeGreaterThanOrEqual(720);
      expect(foot - h).toBeGreaterThanOrEqual(480);
      // Tall masses at the edges, open sightline around the central dog lane.
      if (x > 380 && x < 800) expect(foot - h).toBeGreaterThan(635);
    }
  });
});
