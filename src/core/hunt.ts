import type { PassRequirements, RoundResultStats } from './modes/round-config';
import { wasm, type HuntExports } from './hunt.generated';

// Inline the compiler output so offline play needs no additional fetch.
const bytes = Uint8Array.from(atob(wasm), (c) => c.charCodeAt(0));
const core = new WebAssembly.Instance(new WebAssembly.Module(bytes), {
  mncs: { sin: Math.sin, cos: Math.cos },
}).exports as unknown as HuntExports;

export const mix = (state: number) => Number(core.mncs_hunt_core__mix(BigInt(state >>> 0)));
export const hashStep = (hash: number, unit: number) =>
  Number(core.mncs_hunt_core__hash__step(BigInt(hash), BigInt(unit)));
export const points = core.mncs_hunt_core__points;
export const penalize = (score: number, penalty: number) =>
  Number(core.mncs_hunt_core__penalize(BigInt(score), BigInt(penalty)));
export const horizontal = core.mncs_hunt_core__horizontal;
export const vertical = core.mncs_hunt_core__vertical;
export const launchx = core.mncs_hunt_core__launchx;
export const launchy = core.mncs_hunt_core__launchy;
export const altitudeCorrection = core.mncs_hunt_core__correction;
export const advance = core.mncs_hunt_birds__advance;
export const flushable = core.mncs_hunt_birds__flushable;
export const targetable = core.mncs_hunt_birds__targetable;

export function unmet(req: PassRequirements, stats: RoundResultStats) {
  const mask = core.mncs_hunt_rules__failures(
    stats.score,
    req.minScore,
    stats.hits,
    req.minHits,
    stats.accuracy,
    req.minAccuracy,
    stats.identificationAccuracy,
    req.minIdentificationAccuracy,
    stats.protectedHits,
    req.maxProtectedHits,
    stats.misses,
    stats.nonTargetHits,
    Number(req.maxMistakes !== undefined),
    req.maxMistakes ?? 0,
  );
  return {
    score: mask & 1,
    hits: mask & 2,
    accuracy: mask & 4,
    identification: mask & 8,
    protectedHits: mask & 16,
    mistakes: mask & 32,
  };
}

export function rating(req: PassRequirements, stats: RoundResultStats) {
  const tag = core.mncs_hunt_rules__rating(
    stats.score,
    req.minScore,
    stats.accuracy,
    req.minAccuracy,
    stats.protectedHits,
  );
  return (['C', 'B', 'A', 'S'] as const)[tag]!;
}

// Before the first flush the Phaser clock uses negative infinity as its start time.
export const flushPhase = (ms: number) =>
  Number.isFinite(ms) ? core.mncs_hunt_rules__flush(ms) : 0;
export const boundLift = (ms: number, reduced: boolean) =>
  Number.isFinite(ms) ? core.mncs_hunt_rules__bound(ms, Number(reduced)) : 0;

export const containsPoint = (dx: number, dy: number, rx: number, ry: number) =>
  Boolean(core.mncs_engine_math_picking__ellipse(dx, dy, rx, ry));
export const percentage = (hits: number, total: number) =>
  Math.round(core.mncs_hunt_rules__percent(hits, total));
export const exceeded = core.mncs_hunt_rules__exceeded;

export function weapon(
  paused: boolean,
  ended: boolean,
  reload: boolean,
  ammo: number,
  capacity: number,
  enabled: boolean,
  reserve: number | 'unlimited',
) {
  const tag = core.mncs_hunt_rules__weapon(
    Number(paused),
    Number(ended),
    Number(reload),
    ammo,
    capacity,
    Number(enabled),
    reserve === 'unlimited' ? -1 : reserve,
  );
  return (['ignore', 'fire', 'empty', 'exhausted', 'reload', 'denied'] as const)[tag]!;
}
