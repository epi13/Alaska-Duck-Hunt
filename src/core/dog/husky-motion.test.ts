import { describe, expect, it } from 'vitest';
import {
  patrolStep,
  seekCover,
  huskyBoundLift,
  huskyFlushMotion,
  huskyPatrolMotion,
} from './husky-motion';

describe('Alaskan Husky motion plan', () => {
  it('is deterministic for the same phase and covers the authored patrol poses', () => {
    const sampled = Array.from({ length: 94 }, (_, index) => huskyPatrolMotion(index * 100, 37));
    expect(huskyPatrolMotion(2_000, 37)).toEqual(huskyPatrolMotion(2_000, 37));
    expect(new Set(sampled.map(({ state }) => state))).toEqual(
      new Set([
        'idle',
        'sniff',
        'searchWalk',
        'searchTrot',
        'slowCautious',
        'alert',
        'lookHiddenBird',
      ]),
    );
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

it('turns at a cropped endpoint and never overshoots the search goal', () => {
  expect(patrolStep(0.79, 1, 1, 1000, [0.2, 0.8])).toEqual({ progress: 0.8, direction: -1 });
  expect(patrolStep(0.21, -1, 1, 1000, [0.2, 0.8])).toEqual({ progress: 0.2, direction: 1 });
  const arrive = seekCover(0.5, 0.55, -1, -1, 1000, 'searching', false);
  expect(arrive).toEqual({ progress: 0.55, direction: 1, near: false, state: 'slowCautious' });
  expect(seekCover(arrive.progress, 0.55, 1, -0.2, 10, 'searching', false)).toEqual({
    progress: 0.55,
    direction: -1,
    near: true,
    state: 'sniff',
  });
});

it('keeps the husky on the bank through a water release', () => {
  expect(seekCover(0.25, 0.8, 1, 0.1, 100, 'searching', true).state).toBe('searchWalk');
  expect(seekCover(0.25, 0.8, 1, 0.1, 100, 'signalling', true).state).toBe('lookHiddenBird');
  expect(seekCover(0.25, 0.8, 1, 0.1, 100, 'flushing', true)).toEqual({
    progress: 0.25,
    direction: 1,
    near: false,
    state: 'stopWatch',
  });
  expect(seekCover(0.25, 0.8, 1, 0.1, 100, 'flushing', false).state).toBe('flushReaction');
});
