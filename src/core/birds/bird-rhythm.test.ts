import { describe, expect, it } from 'vitest';
import { birdBehaviorBySpecies, birdBehaviors } from '../../data/bird-behaviors';
import { SeededRandom } from '../rng';
import {
  awayFromDisturbance, cruiseMotion, departureDirection, flightVector, launches, launchVector,
} from './bird-behavior';
import { createFlockPlans, createBirdPlan } from './bird-plan';
import { birdTone, createBirdRhythm } from './bird-rhythm';

const makePlan = (speciesId: string) =>
  createBirdPlan(birdBehaviorBySpecies.get(speciesId)!, new SeededRandom('rhythm-in-review'));

describe('individual and species movement rhythms', () => {
  it('keeps each individual stable without consuming encounter randomness or replacing field marks', () => {
    for (const profile of birdBehaviors) {
      const rng = new SeededRandom('replay-' + profile.speciesId);
      const replay = new SeededRandom('replay-' + profile.speciesId);
      const pack = { ...profile, flockSize: [6, 6] as const };
      const flock = createFlockPlans(pack, rng, 6);
      const snapshot = JSON.stringify(flock);
      const rhythms = flock.map(createBirdRhythm);
      expect(createFlockPlans(pack, replay, 6).map(createBirdRhythm)).toEqual(rhythms);
      expect(rng.next()).toBe(replay.next());
      expect(JSON.stringify(flock)).toBe(snapshot);
      expect(new Set(rhythms.map(rhythm => rhythm.colorValue)).size, profile.speciesId)
        .toBeGreaterThanOrEqual(3);
      expect(new Set(rhythms.map(rhythm => rhythm.poweredMs)).size, profile.speciesId)
        .toBeGreaterThanOrEqual(4);
      for (const { colorValue, wingRate } of rhythms) {
        const channels = birdTone(colorValue).toString(16).match(/../g);
        expect(channels).toEqual(Array(3).fill(colorValue.toString(16)));
        expect(colorValue).toBeGreaterThanOrEqual(238);
        expect(colorValue).toBeLessThanOrEqual(255);
        expect(wingRate).toBeGreaterThanOrEqual(.90);
        expect(wingRate).toBeLessThanOrEqual(1.10);
      }
    }
    expect(createBirdRhythm({ ...makePlan('ptarmigan'), biologicalVariant: 'winter' }).colorValue)
      .toBeGreaterThanOrEqual(247);
  });

  it('distinguishes energetic teal, marine ducks, long-gliding geese and cranes, and swift upland bursts', () => {
    const teal = createBirdRhythm(makePlan('teal'));
    const crane = createBirdRhythm(makePlan('crane'));
    const goose = createBirdRhythm(makePlan('canada-goose'));
    const harlequin = createBirdRhythm(makePlan('harlequin'));
    const grouse = createBirdRhythm(makePlan('grouse'));
    expect(teal.sweep).toBeGreaterThan(harlequin.sweep);
    expect(crane.glideMs).toBeGreaterThan(goose.glideMs);
    expect(goose.glideMs).toBeGreaterThan(teal.glideMs);
    expect(grouse.poweredMs).toBeLessThan(teal.poweredMs);
    expect(crane.idlePace).toBeGreaterThan(harlequin.idlePace);
  });

  it('varies mid-launch motion without shortening takeoff, reversing direction, or changing terminal horizontal speed', () => {
    for (const { speciesId } of birdBehaviors) {
      const first = makePlan(speciesId);
      const second = { ...first, individualVisualSeed: first.individualVisualSeed + 1 };
      const duration = launches[first.takeoffStyle].duration;
      expect(launchVector(first, 0).x).toBe(launchVector(second, 0).x);
      expect(launchVector(first, duration).x).toBe(launchVector(second, duration).x);
      expect(launchVector(first, duration / 2)).not.toEqual(launchVector(second, duration / 2));
      for (const plan of [first, second]) {
        const speeds = [0, duration / 2, duration].map(at => launchVector(plan, at).x);
        expect(speeds.every(speed => Math.sign(speed) === plan.direction)).toBe(true);
        expect(speeds.map(Math.abs).sort((a, b) => a - b)).toEqual(speeds.map(Math.abs));
      }
    }
  });

  it('banks through a reversal and keeps ordinary departures coherent', () => {
    const plan = { ...makePlan('ptarmigan'), flightProfile: 'circlingReturn' as const, glideTimingOffsetMs: 0 };
    const turn = Math.PI / (2 * .7) * 1000;
    const before = cruiseMotion(plan, turn - 450, 300, 720);
    const center = cruiseMotion(plan, turn, 300, 720);
    const after = cruiseMotion(plan, turn + 450, 300, 720);
    expect(Math.sign(before.x)).toBe(plan.direction);
    expect(center.banking).toBe(true);
    expect(center.gliding).toBe(false);
    expect(Math.sign(after.x)).toBe(-plan.direction);
    const steady = makePlan('mallard');
    for (let time = 0; time < 10_000; time += 29) {
      const t = Math.max(0, time + steady.glideTimingOffsetMs) / 1000;
      const legacy = steady.direction * (steady.speed + steady.acceleration * Math.min(2.5, t));
      expect(Math.abs(flightVector(steady, time).x / legacy - 1)).toBeLessThanOrEqual(.023);
    }
  });

  it('prefers to depart away from a clear disturbance, but stays on screen near either edge', () => {
    expect(awayFromDisturbance(600, 300)).toBe(1);
    expect(awayFromDisturbance(400, 700)).toBe(-1);
    expect(awayFromDisturbance(403, 408)).toBeUndefined();
    expect(departureDirection(500, 1000, 220, -1)).toBe(-1);
    expect(departureDirection(500, 1000, 220, 1)).toBe(1);
    expect(departureDirection(85, 1000, 220, -1)).toBe(1);
    expect(departureDirection(915, 1000, 220, 1)).toBe(-1);
  });
});
