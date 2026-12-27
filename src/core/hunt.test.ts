import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { it, expect } from 'vitest';
import { BIRD_EVENTS, BIRD_STATES, transitionBirdState } from './birds/bird-state';
import transitions from './fixtures/transitions.json';
import { sources } from './hunt.generated';
import { SeededRandom, hashSeed } from './rng';
import {
  tick,
  birds,
  aimAxis,
  points,
  recordShot,
  startRound,
  replenish,
  finalScore,
  weapon,
  containsPoint,
  packing,
  pickBird,
  percentage,
  boundLift,
  flushPhase,
} from './hunt';

it('ships the current MNCS game sources', () => {
  for (const [path, file] of [
    ['hunt/core.mncs', 'core'],
    ['hunt/flock.mncs', 'flock'],
    ['hunt/selection.mncs', 'selection'],
    ['hunt/dog.mncs', 'dog'],
    ['hunt/setup.mncs', 'setup'],
    ['hunt/session.mncs', 'session'],
    ['hunt/cover.mncs', 'cover'],
    ['hunt/birds.mncs', 'birds'],
    ['hunt/rules.mncs', 'rules'],
  ] as const) {
    expect(
      createHash('sha256')
        .update(readFileSync('mncs/hunt/' + file + '.mncs'))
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
  const a = recordShot(startRound(2, 0), 'target', 70);
  const b = recordShot(startRound(2, 0), 'target', 170);
  expect(recordShot(a, 'miss', 100).score).toBe(0);
  expect(recordShot(b, 'miss', 100).score).toBe(70);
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

it('keeps independent rounds and releases temporary records during endless play', () => {
  const original = startRound(4, 1);
  let state = recordShot(original, 'target', 700);
  state = recordShot(state, 'target', 300);
  expect(state.combo).toBe(2);
  state = recordShot(state, 'other', 50);
  state = recordShot(state, 'protected', 200);
  expect(state).toEqual({
    ammo: 0,
    reloadsRemaining: 1,
    shots: 4,
    hits: 2,
    combo: 0,
    misses: 0,
    protectedHits: 1,
    nonTargetHits: 1,
    score: 750,
  });
  expect(recordShot(state, 'target', 100)).toEqual(state);
  expect(replenish(state, 4)).toMatchObject({ ammo: 4, reloadsRemaining: 0 });
  expect(finalScore(state, 50, 50, 120, true, 30)).toBe(900);
  expect(finalScore(state, 49, 50, 120, false, 30)).toBe(750);
  let endless = startRound(1, 'unlimited');
  for (let i = 0; i < 125000; i++) endless = replenish(recordShot(endless, 'target', 100), 1);
  expect(endless).toMatchObject({
    shots: 125000,
    hits: 125000,
    score: 12500000,
    reloadsRemaining: 'unlimited',
  });
  expect(original).toEqual(startRound(4, 1));
});

it('keeps timer thresholds and keyboard limits inclusive', () => {
  expect(tick(11, 1000, false, false)).toEqual({ left: 10, warn: true, expired: false });
  expect(tick(10, 10000, false, true)).toEqual({ left: 0, warn: false, expired: true });
  expect(tick(0, 1000, true, false)).toEqual({ left: 0, warn: false, expired: false });
  expect(aimAxis(50, 800, true, false, 1, 1000)).toBe(30);
  expect(aimAxis(750, 800, false, true, 1, 1000)).toBe(770);
});

it('applies deadlines once, prioritizes a disturbance and respects spawn limits', () => {
  const act = (state: (typeof BIRD_STATES)[number], ms: number, due = false, pending = false) =>
    birds.action(
      BIRD_STATES.indexOf(state),
      ms,
      Number(due),
      Number(pending),
      900,
      500,
      145,
      330,
      0,
    );
  for (const [state, threshold, action] of [
    ['resting', 2000, 'Idle'],
    ['diving', 1650, 'Idle'],
    ['revealing', 900, 'Reveal'],
    ['hit', 180, 'Fall'],
    ['alert', 500, 'Orient'],
    ['standingBonus', 500, 'Orient'],
    ['preTakeoff', 145, 'Launch'],
    ['takeoff', 330, 'Depart'],
    ['landing', 620, 'Settle'],
  ] as const) {
    expect(act(state, threshold - 0.01)).toBe(birds.actions.Hold);
    expect(act(state, threshold)).toBe(birds.actions[action]);
  }
  expect(act('resting', 2500, false, true)).toBe(birds.actions.Hold);
  expect(act('resting', 2500, true, true)).toBe(birds.actions.Disturb);
  expect(birds.escalation(300000, 1)).toBe(1.9);
  expect(birds.spawn(1000, 0, 1000, 1, 0, 1, 2)).toBe(0);
  expect(birds.spawn(1001, 0, 1000, 1, 0, 1, 2)).toBe(1);
  expect(birds.spawn(1001, 0, 1000, 1, 0, 2, 2)).toBe(0);
  expect(birds.spawn(1001, 0, 1000, 1, 1, 1, 2)).toBe(0);
});

it('keeps stable depth order for assisted contacts, exact hits and hidden birds', () => {
  const direct = {
    active: true,
    targetable: true,
    depth: -3,
    hitCenter: { x: 0, y: 0 },
    containsHitPoint: () => true,
  };
  const near = { ...direct, depth: -1, hitCenter: { x: 18, y: 24 }, containsHitPoint: () => false };
  const tie = { ...direct, depth: -1 };
  const list = [
    direct,
    near,
    tie,
    { ...direct, depth: 4, active: false },
    { ...direct, depth: 5, targetable: false },
  ];
  expect(pickBird(list, 0, 0, 30)).toBe(near);
  expect(pickBird(list, 0, 0, 29)).toBe(tie);
  expect(pickBird([near], 0, 0, 0)).toBeUndefined();
  expect(pickBird([direct, near], 0, 0, 0)).toBe(direct);
});

it('alternates both flanks before staggering rows and retains exact clearance boundaries', () => {
  expect(packing.attempts(1)).toBe(6);
  const proposals = Array.from({ length: packing.attempts(0) }, (_, i) => [
    packing.slotX(400, 800, 80, 1, -0.01, 3, i),
    packing.slotY(300, 80, 1, 0, i),
  ]);
  expect(proposals).toEqual(
    [300, 352, 248, 400, 200].flatMap((y) => [
      [240, y],
      [560, y],
    ]),
  );
  expect(packing.slotX(100, 800, 80, 1, -0.25, 3, 0)).toBe(40);
  expect(packing.enough(150, 100, 1)).toBe(1);
  expect(packing.enough(92, 100, 0)).toBe(1);
  expect(packing.fits(42, 100)).toBe(1);
  expect(packing.fits(41.99, 100)).toBe(0);
});
