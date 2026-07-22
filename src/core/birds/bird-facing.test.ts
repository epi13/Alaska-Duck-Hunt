import { describe, expect, it } from 'vitest';
import { createVelocityFacing, shouldFlipSprite, updateVelocityFacing } from './bird-facing';

describe('sprite facing', () => {
  it('normalizes left- and right-authored sheets to either travel direction', () => {
    expect(shouldFlipSprite('right', 1)).toBe(false);
    expect(shouldFlipSprite('right', -1)).toBe(true);
    expect(shouldFlipSprite('left', -1)).toBe(false);
    expect(shouldFlipSprite('left', 1)).toBe(true);
  });

  it('follows sustained positive and negative velocity', () => {
    const right = updateVelocityFacing(createVelocityFacing('left'), 120, 'flying', 80);
    const left = updateVelocityFacing(right, -120, 'flying', 80);
    expect(right.facing).toBe('right');
    expect(left.facing).toBe('left');
  });

  it('retains facing through the zero-velocity dead zone and brief reversals', () => {
    const initial = createVelocityFacing('right');
    expect(updateVelocityFacing(initial, 2, 'flying', 500).facing).toBe('right');
    const brief = updateVelocityFacing(initial, -80, 'flying', 30);
    expect(brief.facing).toBe('right');
    expect(updateVelocityFacing(brief, 0, 'flying', 30)).toEqual(initial);
  });

  it('changes once when a circling return crosses its horizontal apex', () => {
    let facing = createVelocityFacing('right');
    for (const velocity of [55, 22, 5, -4, -18, -45, -70]) facing = updateVelocityFacing(facing, velocity, 'returning', 40);
    expect(facing.facing).toBe('left');
    expect(facing.candidateFacing).toBeUndefined();
  });

  it('uses approach velocity for a landing reversal and retains it after touchdown', () => {
    let facing = createVelocityFacing('left');
    facing = updateVelocityFacing(facing, 95, 'descending', 80);
    expect(facing.facing).toBe('right');
    facing = updateVelocityFacing(facing, 0, 'landing', 700);
    expect(facing.facing).toBe('right');
    expect(updateVelocityFacing(facing, -7, 'walking', 200).facing).toBe('right');
    expect(updateVelocityFacing(facing, -24, 'walking', 80).facing).toBe('left');
  });
});
