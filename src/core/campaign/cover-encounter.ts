import { cover } from '../hunt';
import type { NormalizedPoint } from '../scenes/scene-map';

export type CoverCue = 'scent' | 'water';
export type CoverPhase = 'searching' | 'signalling' | 'flushing' | 'watching';

export interface CoverTiming {
  readonly startedAt: number;
  readonly signalledAt?: number;
  readonly releasedAt?: number;
  readonly visibleAt?: number;
}

export const COVER_CAP = 4;
export const COVER_PAIR_LIMIT = 2;
export const FIRST_COVER_AT = 350;

const phaseTags = {
  searching: cover.phases.Searching,
  signalling: cover.phases.Signalling,
  flushing: cover.phases.Flushing,
  watching: cover.phases.Watching,
} as const;
const phaseNames = Object.fromEntries(
  Object.entries(phaseTags).map(([name, tag]) => [tag, name]),
) as Record<number, CoverPhase>;

export function coverPhase(nowMs: number, time: CoverTiming): CoverPhase {
  const phase = cover.phase(
    nowMs,
    Number(time.signalledAt !== undefined),
    Number(time.visibleAt !== undefined),
    time.visibleAt ?? 0,
  );
  return phaseNames[phase]!;
}

export function clearForNext(nowMs: number, time: CoverTiming) {
  return Boolean(
    cover.ready(
      nowMs,
      Number(time.visibleAt !== undefined),
      time.visibleAt ?? 0,
      Number(time.releasedAt !== undefined),
      time.releasedAt ?? 0,
    ),
  );
}

export function canSignalCover(
  nowMs: number,
  startedAt: number,
  isDogNear: boolean,
  cue: CoverCue,
) {
  return Boolean(cover.signal(nowMs, startedAt, Number(isDogNear), Number(cue === 'water')));
}

export function canReleaseCover(nowMs: number, signalledAt: number, cue: CoverCue) {
  return Boolean(cover.release(nowMs, signalledAt, Number(cue === 'water')));
}

export const nextCoverAt = cover.schedule;

export function isLookalikeWave(index: number) {
  return Boolean(cover.lookalike(index));
}

export function encounterSize(index: number, paired: boolean, remaining: number) {
  return cover.count(index, Number(paired), remaining, COVER_PAIR_LIMIT);
}

export function isCoverOnScreen(point: NormalizedPoint, width: number, height: number) {
  return Boolean(cover.visible(point.x, point.y, width, height));
}

export function coverWeight(sameSite: boolean, sameSpecies: boolean) {
  return cover.weight(Number(sameSite), Number(sameSpecies));
}

export function shouldOpenCover(nowMs: number, nextAt: number, time?: CoverTiming) {
  return Boolean(
    cover.open(
      nowMs,
      nextAt,
      Number(time !== undefined),
      Number(time?.visibleAt !== undefined),
      time?.visibleAt ?? 0,
      Number(time?.releasedAt !== undefined),
      time?.releasedAt ?? 0,
    ),
  );
}

export function observeCover(time: CoverTiming, exposed: boolean) {
  return Boolean(
    cover.observe(
      Number(time.releasedAt !== undefined),
      Number(time.visibleAt !== undefined),
      Number(exposed),
    ),
  );
}

export function coverResponse(
  phase: CoverPhase,
  nowMs: number,
  time: CoverTiming,
  near: boolean,
  cue: CoverCue,
) {
  return cover.respond(
    phaseTags[phase],
    nowMs,
    time.startedAt,
    Number(near),
    Number(cue === 'water'),
    Number(time.releasedAt !== undefined),
    time.signalledAt ?? 0,
  );
}

export function sampleGroup(wave: number, draw: number, remaining: number) {
  return cover.group(wave, draw, remaining, COVER_PAIR_LIMIT);
}
