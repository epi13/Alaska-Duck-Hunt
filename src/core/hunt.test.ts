import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { it, expect } from 'vitest';
import { BIRD_EVENTS, BIRD_STATES, transitionBirdState } from './birds/bird-state';
import transitions from './fixtures/transitions.json';
import { sources } from './hunt.generated';
import { SeededRandom, hashSeed } from './rng';
import { points, penalize, weapon, containsPoint, percentage, boundLift, flushPhase } from './hunt';

it('ships the current MNCS game sources', () => {
  for (const [path, file] of [
    ['hunt/core.mncs', 'hunt'],
    ['hunt/birds.mncs', 'birds'],
    ['hunt/rules.mncs', 'rules'],
  ] as const) {
    expect(
      createHash('sha256')
        .update(readFileSync('mncs/' + file + '.mncs'))
        .digest('hex'),
    ).toBe(sources[path]);
  }
});

it('matches all 690 original bird transitions from 7a0b0d6', () => {
  for (const event of BIRD_EVENTS) {
    for (const revealBeforeFlush of [false, true]) {
      const row = BIRD_STATES.map((state) =>
        BIRD_STATES.indexOf(transitionBirdState(state, event, { revealBeforeFlush })),
      );
      expect(row.join(',')).toBe(transitions[event][Number(revealBeforeFlush)]);
    }
  }
});

it('replays UTF-16 seeds, unsigned rollover and fork counters', () => {
  for (const text of ['', '🦆', '2026-12-26', 'Tundra']) {
    let seed = 2166136261;
    for (let i = 0; i < text.length; i++) seed = Math.imul(seed ^ text.charCodeAt(i), 16777619);
    expect(hashSeed(text)).toBe(seed >>> 0);
    const stream = new SeededRandom(text);
    let counter = seed >>> 0;
    for (let i = 0; i < 256; i++) {
      counter += 0x6d2b79f5;
      let x = Math.imul(counter ^ (counter >>> 15), counter | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      expect(stream.next()).toBe(((x ^ (x >>> 14)) >>> 0) / 4294967296);
    }
    expect(stream.fork('flock').next()).toBe(new SeededRandom(counter + ':flock').next());
  }
});

it('preserves binary64 scoring before rounding and clamps penalties', () => {
  for (const distance of [-1, 0, 0.25, 1, 2])
    for (const speed of [0, 0.5, 1, 1.5, 2])
      for (const combo of [-1, 0, 3, 15, 16, 42]) {
        const expected =
          500 *
          1.2 *
          (0.85 + Math.min(1, Math.max(0, distance)) * 0.35) *
          (0.9 + Math.min(1.5, Math.max(0.5, speed)) * 0.2) *
          (1 + Math.min(1.25, Math.max(0, combo) * 0.08));
        expect(points(500, 1.2, distance, speed, combo)).toBe(expected);
      }
  expect(penalize(70, 100)).toBe(0);
  expect(penalize(170, 100)).toBe(70);
});

it('gates firing and reloading in all magazine and reserve states', () => {
  for (const paused of [false, true])
    for (const ended of [false, true])
      for (const enabled of [false, true])
        for (const reserve of [0, 1, 'unlimited'] as const)
          for (const ammo of [0, 1, 3]) {
            const available = enabled && reserve !== 0;
            const stopped = paused || ended;
            expect(weapon(paused, ended, false, ammo, 3, enabled, reserve)).toBe(
              stopped ? 'ignore' : ammo ? 'fire' : available ? 'empty' : 'exhausted',
            );
            expect(weapon(paused, ended, true, ammo, 3, enabled, reserve)).toBe(
              stopped ? 'ignore' : !available ? 'denied' : ammo === 3 ? 'ignore' : 'reload',
            );
          }
});

it('handles degenerate sprites, empty rounds and the pre-flush clock', () => {
  expect(containsPoint(0, 0, 0, 2)).toBe(false);
  expect(containsPoint(-4, 0, 4, 2)).toBe(true);
  expect(containsPoint(4, 2, 4, 2)).toBe(false);
  expect(percentage(0, 0)).toBe(0);
  expect(percentage(2, 3)).toBe(67);
  expect(boundLift(Infinity, false)).toBe(0);
  expect(flushPhase(Infinity)).toBe(0);
});
