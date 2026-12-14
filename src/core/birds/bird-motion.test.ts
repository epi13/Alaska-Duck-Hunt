import { describe, expect, it } from 'vitest';
import { birdBehaviorBySpecies, birdBehaviors } from '../../data/bird-behaviors';
import { SeededRandom } from '../rng';
import { cruiseMotion, flockAlarmDelay, launches, launchVector } from './bird-behavior';
import { motionPose, type FacingDirection } from './bird-facing';
import { createBirdPlan, createFlockPlans } from './bird-plan';
import { canFlush } from './bird-state';

const planFor = (id: string) => createBirdPlan(birdBehaviorBySpecies.get(id)!, new SeededRandom('flight'));

describe('movement follows authored poses and active game time', () => {
  it('turns a leftward descent by mirroring instead of rolling the sprite upside down', () => {
    for (const vx of [-450, -50, 50, 450]) {
      for (const vy of [-200, -20, 0, 20, 200]) {
        const pose = motionPose(1, 0, vx, vy, 2, 0.08);
        expect(pose.direction).toBe(Math.sign(vx));
        expect(Math.abs(pose.pitch)).toBeLessThanOrEqual(0.16);
        if (vy) expect(Math.sign(pose.pitch * vx)).toBe(Math.sign(vy));
      }
    }
    expect(motionPose(-1, 0, 1, 30, 2, 1).direction).toBe(-1);
    expect(motionPose(1, 0, -2, -90, 2, 1).direction).toBe(1);
  });

  it('follows velocity in both halves of circling returns for all species without inverting', () => {
    for (const { speciesId } of birdBehaviors) {
      const plan = { ...planFor(speciesId), flightProfile: 'circlingReturn' as const };
      let pose = { direction: plan.direction as FacingDirection, pitch: 0 };
      const directions = new Set<number>();
      for (let ms = 0; ms < 8_000; ms += 33) {
        const { x, y } = cruiseMotion(plan, ms, 300, 720);
        pose = motionPose(pose.direction, pose.pitch, x, y, plan.maximumTurnRate, 0.033);
        if (Math.abs(x) >= 4) expect(pose.direction).toBe(Math.sign(x));
        expect(Math.abs(pose.pitch)).toBeLessThanOrEqual(0.271);
        directions.add(pose.direction);
      }
      expect(directions.size).toBe(2);
    }
  });

  it('distinguishes a vertical launch, a long water run, and an explosive flush', () => {
    const mallard = planFor('mallard');
    const eider = planFor('eider');
    const grouse = planFor('grouse');
    expect(Math.abs(launchVector(eider, 0).x)).toBeGreaterThan(Math.abs(launchVector(mallard, 0).x));
    expect(launchVector(eider, 0).y).toBeCloseTo(0);
    expect(launchVector(mallard, 0).y).toBeLessThan(-mallard.climbRate);
    expect(launches[grouse.takeoffStyle].duration).toBeLessThan(launches[eider.takeoffStyle].duration);
  });

  it('alternates glides and climbs and corrects altitude rather than drifting off screen', () => {
    for (const { speciesId } of birdBehaviors) {
      const plan = planFor(speciesId);
      const snapshots = Array.from({ length: 70 }, (_, i) => cruiseMotion(plan, i * 50, 220, 720));
      expect(snapshots.some(v => v.gliding), speciesId).toBe(true);
      expect(snapshots.some(v => !v.gliding), speciesId).toBe(true);
      expect(cruiseMotion(plan, 1_000, 30, 720).y).toBeGreaterThan(0);
      expect(cruiseMotion(plan, 1_000, 680, 720).y).toBeLessThan(0);
    }
  });

  it('respects caps and propagates alarm only to nearby flockmates awaiting a flush', () => {
    const profile = { ...birdBehaviorBySpecies.get('goose')!, formation: ['single'] as const };
    expect(createFlockPlans(profile, new SeededRandom(2), 0)).toEqual([]);
    const pair = createFlockPlans(profile, new SeededRandom(2), 2);
    expect(pair.map(bird => bird.formation)).toEqual(['pair', 'pair']);
    expect(pair[0]!.flockId).toBe(pair[1]!.flockId);
    expect(flockAlarmDelay(pair[1]!, 80)).toBeGreaterThan(flockAlarmDelay(pair[1]!, 10)!);
    expect(flockAlarmDelay(pair[1]!, 900)).toBeUndefined();
    expect(canFlush('resting')).toBe(true);
    expect(canFlush('alert')).toBe(false);
    expect(canFlush('landing')).toBe(false);
    expect(canFlush('returning')).toBe(false);
  });
});
