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

export function coverPhase(nowMs: number, time: CoverTiming): CoverPhase {
  if (time.visibleAt !== undefined) return nowMs - time.visibleAt < 530 ? 'flushing' : 'watching';
  return time.signalledAt === undefined ? 'searching' : 'signalling';
}

export function canSignalCover(
  nowMs: number,
  startedAt: number,
  isDogNear: boolean,
  cue: CoverCue,
) {
  const elapsed = nowMs - startedAt;
  // Water encounters surface on their own; the dog can watch from the bank.
  if (cue === 'water') return elapsed >= 1_520;
  return (isDogNear && elapsed >= 690) || elapsed >= 3_650;
}

export function canReleaseCover(nowMs: number, signalledAt: number, cue: CoverCue) {
  return nowMs - signalledAt >= (cue === 'water' ? 590 : 690);
}

export function nextCoverAt(
  startedAt: number,
  releasedAt: number,
  cadenceMs: number,
  jitterMs: number,
) {
  // Leave breathing room after a slow approach, rather than stacking new cover groups.
  return Math.max(startedAt + cadenceMs + jitterMs, releasedAt + 1_620);
}

export function isLookalikeWave(index: number) {
  return index > 1 && index % 5 === 3;
}

export function encounterSize(index: number, paired: boolean, remaining: number) {
  return Math.min(remaining, index === 0 || !paired ? 1 : COVER_PAIR_LIMIT);
}

export function isCoverOnScreen(point: NormalizedPoint, width: number, height: number) {
  const horizontal = Math.min(54, width * 0.09);
  return (
    point.x >= horizontal &&
    point.x <= width - horizontal &&
    point.y >= height * 0.33 &&
    point.y < height * 0.94
  );
}
