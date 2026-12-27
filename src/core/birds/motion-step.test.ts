import { expect, it } from 'vitest';
import { birds, cover, motion } from '../hunt';
import {
  coverPhase,
  coverResponse,
  observeCover,
  shouldOpenCover,
  sampleGroup,
} from '../campaign/cover-encounter';
import { BIRD_STATES } from './bird-state';

it('steers surface birds inwards and keeps a whole silhouette on screen', () => {
  const walking = BIRD_STATES.indexOf('walking');
  const swimming = BIRD_STATES.indexOf('swimming');
  expect(motion.surface(walking, 30, 20, 640, -1, 0.5).x).toBe(24);
  expect(motion.surface(swimming, 29, 20, 640, -1, 0.5).x).toBe(33);
  expect(motion.surface(walking, 611, 20, 640, 1, 0.5).vx).toBe(-12);
  for (const state of BIRD_STATES) {
    const tag = BIRD_STATES.indexOf(state);
    expect(Boolean(motion.retire(tag, -50, 20, 640, 100))).toBe(state === 'escaped');
    expect(Boolean(motion.retire(tag, -51, 20, 640, 100))).toBe(
      !motion.surfaceBound(tag) && state !== 'descending',
    );
  }
});

it('snaps the landing anchor without division by zero and waits for a full fall', () => {
  expect(motion.landing(20, 50, 20, 75, 0, 0, 0, 140, 0.02)).toEqual({
    x: 20,
    y: 75,
    vx: 0,
    vy: 0,
    moving: false,
    cue: motion.cues.Land,
  });
  expect(motion.landing(20, 50, 50, 115, 30, 40, 50, 140, 0.02).moving).toBe(true);
  expect(motion.drop(0, 580, 720, 1).cue).toBe(motion.cues.None);
  expect(motion.drop(0, 581, 720, 1).cue).toBe(motion.cues.Fallen);
});

it('checks descent after integration and gives it priority over an animation change', () => {
  const fly = (x: number, elapsed: number) =>
    motion.airborne(
      BIRD_STATES.indexOf('flying'),
      x,
      200,
      1000,
      100,
      50,
      0.1,
      elapsed,
      2000,
      1,
      1,
      0,
      1,
      1,
    );
  expect(fly(870, 320).cue).toBe(motion.cues.None);
  expect(fly(870, 321).cue).toBe(motion.cues.Glide);
  expect(fly(871, 321).cue).toBe(motion.cues.Descend);
  expect(fly(100, 2000).cue).toBe(motion.cues.Descend);
});

it('keeps the dog and flock alarm rules separate from campaign release', () => {
  const resting = BIRD_STATES.indexOf('resting');
  expect(birds.alarm(resting, 0, 1, 0, 0, 0)).toBe(0);
  expect(birds.alarm(resting, 0, 1, 1, 0, 1)).toBe(1);
  expect(birds.alarm(resting, 0, 0, 1, 1, 1)).toBe(0);
  expect(birds.alarm(resting, 1, 0, 1, 0, 1)).toBe(0);
  expect(motion.idle(BIRD_STATES.indexOf('swimming'), 1, 1)).toBe(BIRD_STATES.indexOf('diving'));
  expect(motion.idle(BIRD_STATES.indexOf('swimming'), 1, 0)).toBe(resting);
});

it('gates campaign hits on exposure, viewport edges and both sources of occlusion', () => {
  const state = BIRD_STATES.indexOf('takeoff');
  expect(birds.screened(5, 0, 640, 480, 0.699)).toBe(0);
  expect(birds.screened(5, 0, 640, 480, 0.7)).toBe(1);
  expect(birds.screened(636, 0, 640, 480, 0)).toBe(1);
  expect(birds.exposed(state, 1, 1, 0, 219.9)).toBe(0);
  expect(birds.exposed(state, 1, 1, 0, 220)).toBe(1);
  expect(birds.exposed(state, 1, 1, 1, 220)).toBe(0);
  expect(birds.eligible(state, 1, 0, 1, 0, 0)).toBe(0);
  expect(birds.eligible(state, 1, 1, 1, 0.72, 0)).toBe(0);
  expect(birds.eligible(state, 1, 1, 1, 0, 0.72)).toBe(0);
  expect(birds.eligible(state, 1, 1, 1, 0.71, 0.71)).toBe(1);
});

it('signals once, releases once, then waits for exposure or a timeout', () => {
  const start = { startedAt: 0 };
  expect(coverResponse('searching', 5000, start, true, 'scent')).toBe(cover.responses.Signal);
  const signal = { ...start, signalledAt: 0 };
  expect(coverResponse('signalling', 590, signal, false, 'water')).toBe(cover.responses.FlushWater);
  expect(coverResponse('signalling', 690, signal, true, 'scent')).toBe(cover.responses.FlushScent);
  const released = { ...signal, releasedAt: 690 };
  expect(coverResponse('signalling', 900, released, true, 'scent')).toBe(cover.responses.Wait);
  expect(observeCover(released, true)).toBe(true);
  expect(shouldOpenCover(4689, 1000, released)).toBe(false);
  expect(shouldOpenCover(4690, 1000, released)).toBe(true);
  const seen = { ...released, visibleAt: 1000 };
  expect(observeCover(seen, true)).toBe(false);
  expect(coverPhase(1529, seen)).toBe('flushing');
  expect(coverPhase(1530, seen)).toBe('watching');
  expect(shouldOpenCover(1800, 1000, seen)).toBe(true);
});

it('keeps the original inclusive release ranges and pair probability', () => {
  expect(cover.stagger(500, 1, 0)).toBe(710);
  expect(cover.stagger(500, 1, 1 - 2 ** -32)).toBe(880);
  expect(cover.following(0, 1000, 5000, 0)).toBe(4570);
  expect(cover.following(0, 1000, 5000, 1 - 2 ** -32)).toBe(5470);
  expect(sampleGroup(1, 0.6899, 3)).toBe(2);
  expect(sampleGroup(1, 0.69, 3)).toBe(1);
  expect(cover.intensity(2000)).toBe(0);
  expect(cover.intensity(2001)).toBeLessThan(0);
});
