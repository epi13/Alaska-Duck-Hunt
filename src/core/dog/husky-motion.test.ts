import { describe, expect, it } from 'vitest';
import { huskyBoundLift, huskyFlushMotion, huskyPatrolMotion, huskySearchMotion, huskySearchPlan, stepHuskyToward } from './husky-motion';

describe('Alaskan Husky motion plan', () => {
  it('is deterministic for the same phase and covers the authored patrol poses', () => {
    const sampled = Array.from({ length: 94 }, (_, index) => huskyPatrolMotion(index * 100, 37));
    expect(huskyPatrolMotion(2_000, 37)).toEqual(huskyPatrolMotion(2_000, 37));
    expect(new Set(sampled.map(({ state }) => state))).toEqual(new Set([
      'idle', 'sniff', 'searchWalk', 'searchTrot', 'slowCautious', 'alert', 'lookHiddenBird',
    ]));
  });

  it('aligns bound, reaction, watch, and run states to a flush event', () => {
    expect(huskyFlushMotion(0)?.state).toBe('boundCover');
    expect(huskyFlushMotion(300)?.state).toBe('flushReaction');
    expect(huskyFlushMotion(600)?.state).toBe('stopWatch');
    expect(huskyFlushMotion(1_000)?.state).toBe('run');
    expect(huskyFlushMotion(1_300)).toBeUndefined();
  });

  it('removes the airborne presentation in reduced-motion mode', () => {
    expect(huskyBoundLift(140, false)).toBeCloseTo(18);
    expect(huskyBoundLift(140, true)).toBe(0);
  });
});

describe('habitat-aware husky search', () => {
  it('varies how the same dog takes scent without treating sea birds like land birds', () => {
    const profiles = [.1, .5, .9].map((value) => huskySearchPlan('scent', value));
    expect(profiles.map(({ style }) => style)).toEqual(['quartering', 'direct', 'methodical']);
    expect(profiles.map((profile) => huskySearchMotion(profile, 'searching', 520, .2).state))
      .toEqual(['searchTrot', 'searchTrot', 'sniff']);
    expect(huskySearchMotion(profiles[1]!, 'signalling', 140, 0).state).toBe('alert');
    expect(huskySearchMotion(profiles[2]!, 'flushing', 240, 0).state).toBe('flushReaction');
    for (const variation of [0, .5, .99]) {
      const bank = huskySearchPlan('water', variation);
      expect(bank.style).toBe('shoreWatch');
      expect(huskySearchMotion(bank, 'searching', 400, .018)).toEqual({ state: 'stopWatch', speedFactor: 0 });
      expect(huskySearchMotion(bank, 'flushing', 10, .16).state).toBe('stopWatch');
    }
  });

  it('accelerates, brakes, reverses without running backwards, and never crosses a goal', () => {
    const first = stepHuskyToward(.33, 0, .31, .016);
    const second = stepHuskyToward(.33, first.velocity, .31, .016);
    expect(first.velocity).toBeGreaterThan(0);
    expect(second.delta).toBeGreaterThan(first.delta);
    const brake = stepHuskyToward(.1, second.velocity, 0, .016);
    expect(brake.velocity).toBeLessThan(second.velocity);
    expect(stepHuskyToward(-.2, second.velocity, .31, .016).velocity).toBeLessThan(0);
    expect(stepHuskyToward(.0002, .35, .31, .05)).toEqual({ delta: .0002, velocity: 0 });
  });
});
