import { describe, expect, it } from 'vitest';
import { CAMPAIGN_LOCATION_IDS } from '../campaign/campaign-progression';
import {
  coverRecoil,
  foliageDeflection,
  foliageRowShift,
  windAt,
  type CoverRustle,
} from './landscape-weather';
import { breezeFor, createWeatherField, foliageMaterial } from '../../data/landscape-weather';
import { landscapes } from '../../data/landscapes';
import { campaignHabitats } from '../../data/campaign-habitats';

describe('regional weather field', () => {
  it('carries a gust downwind in plate space, independent of sampling order or frame rate', () => {
    const breeze = { direction: 1, exposure: 1, seconds: 4.8, travel: 0.875 } as const;
    const windward = { x: 0.25, y: 0.87 };
    const leeward = { x: 0.73, y: 0.87 };
    const offset = (leeward.x - windward.x) * breeze.travel * breeze.seconds;
    for (let t = 0; t < 22; t += 0.15)
      expect(windAt(breeze, 'qa', windward, t)).toBeCloseTo(
        windAt(breeze, 'qa', leeward, t + offset),
        10,
      );
    expect(windAt(breeze, 'qa', windward, 3.12)).not.toBe(windAt(breeze, 'qa', leeward, 3.12));
    expect(windAt(breeze, 'qa', windward, 3.12)).not.toBe(windAt(breeze, 'other', windward, 3.12));
  });

  it('stays continuous between wind packets', () => {
    const point = { x: 0.5, y: 0.8 };
    const breeze = breezeFor('aleutian', 'wind');
    const t = (1 + point.x * breeze.travel + point.y * 0.26) * breeze.seconds;
    expect(windAt(breeze, 'qa', point, t - 0.00001)).toBeCloseTo(
      windAt(breeze, 'qa', point, t + 0.00001),
      4,
    );
  });

  it.each(CAMPAIGN_LOCATION_IDS)('renders bounded, varied wind and a live fringe at %s', (id) => {
    const field = createWeatherField(id, campaignHabitats[id].weather, 'weather-qa');
    const values = Array.from({ length: 121 }, (_, i) => field.wind({ x: 0.53, y: 0.9 }, i / 10));
    const [min, max] = [Math.min(...values), Math.max(...values)];
    expect(max - min).toBeGreaterThan(0.1);
    expect(Math.max(Math.abs(min), Math.abs(max))).toBeLessThan(1.8);
    expect(
      landscapes[id].apron.some(([frame]) => foliageMaterial(campaignHabitats[id].atlas, frame)),
    ).toBe(true);
    expect(field.light.intensity).toBeLessThan(0.24);
    expect(field.light.x).toBeGreaterThan(0.17);
    expect(field.light.x).toBeLessThan(0.85);
    expect(landscapes[id].apron.every(([, , y]) => y >= 720)).toBe(true);
  });

  it('distinguishes storm-exposed beach grass, sheltered spruce, and winter bounce', () => {
    expect(breezeFor('aleutian', 'wind').exposure).toBeGreaterThan(
      breezeFor('interior', 'clear').exposure * 2,
    );
    expect(breezeFor('arctic', 'wind').direction).toBe(-1);
    const river = createWeatherField('river', 'clear', 'sun');
    const willow = createWeatherField('willow', 'clear', 'sun');
    expect(river.light.tint).toBe('#ffbd87');
    expect(willow.light.tint).toBe('#d8edff');
    expect(willow.motes).toBe('snow');
    expect(createWeatherField('alpine', 'wind', 'qa').motes).not.toBe('snow');
  });
});

describe('planted flex and local recoil', () => {
  it('bends tips while root rows stay fixed; equal opposing poses mirror', () => {
    for (const y of [171, 174, 199]) expect(foliageRowShift(y, 200, 30, 1)).toBe(0);
    expect(foliageRowShift(0, 200, 30, 1)).toBe(30);
    expect(foliageRowShift(30, 200, 30, 0.8)).toBeGreaterThan(foliageRowShift(110, 200, 30, 0.8));
    expect(foliageRowShift(75, 200, 30, -0.8)).toBe(-foliageRowShift(75, 200, 30, 0.8));
    expect(foliageRowShift(0, 200, 30, 0)).toBe(0);
  });

  it('moves grass more than woody crowns, with stone and deadfall excluded', () => {
    expect(foliageDeflection('blade', 0.85, 1, 0, 0)).toBeGreaterThan(
      foliageDeflection('crown', 0.85, 1, 0, 0) * 3,
    );
    expect(foliageMaterial('aleutian-coast', 8)).toBeUndefined();
    expect(foliageMaterial('winter-willow', 10)).toBeUndefined();
    expect(foliageMaterial('coastal-delta', 14)).toBeUndefined();
  });

  it('delays and damps a nearby scent rustle without rustling dry leaves for a water cue', () => {
    const center = { x: 0.5, y: 0.76 };
    const near = { x: 0.527, y: 0.77 };
    const far = { x: 0.82, y: 0.79 };
    const event = (intensity: number): CoverRustle => ({
      id: 'matsu-reed',
      cue: 'scent',
      point: center,
      intensity,
    });
    expect(coverRecoil(event(1), center, true)).toBe(0);
    expect(Math.abs(coverRecoil(event(0.958), center, true))).toBeGreaterThan(0.51);
    expect(Math.abs(coverRecoil(event(0.958), near, false))).toBeLessThan(0.05);
    expect(Math.abs(coverRecoil(event(0.92), near, false))).toBeGreaterThan(0.11);
    expect(Math.abs(coverRecoil(event(0.002), center, true))).toBeLessThan(0.02);
    expect(coverRecoil(event(0.9), far, false)).toBe(0);
    expect(coverRecoil({ ...event(0.9), cue: 'water' }, center, true)).toBe(0);
  });
});
