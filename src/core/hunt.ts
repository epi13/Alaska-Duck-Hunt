import type { PassRequirements, RoundResultStats } from './modes/round-config';
import { wasm, tags, type HuntExports, type RoundHandle } from './hunt.generated';

// Inline the compiler output so offline play needs no additional fetch.
const bytes = Uint8Array.from(atob(wasm), (c) => c.charCodeAt(0));
const core = new WebAssembly.Instance(new WebAssembly.Module(bytes), {
  mncs: { sin: Math.sin, cos: Math.cos },
}).exports as unknown as HuntExports;

export const mix = (state: number) => Number(core.mncs_hunt_core__mix(BigInt(state >>> 0)));
export const hashStep = (hash: number, unit: number) =>
  Number(core.mncs_hunt_core__hash__step(BigInt(hash), BigInt(unit)));
export const points = core.mncs_hunt_core__points;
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

// Read through generated accessors so field offsets remain compiler-owned.
// Release all temporary records before control returns to Phaser.
function snapshot(handle: RoundHandle) {
  const reserve = core.mncs_hunt_session__reserve(handle);
  return {
    ammo: core.mncs_hunt_session__ammo(handle),
    reloadsRemaining: reserve === -1 ? ('unlimited' as const) : reserve,
    shots: core.mncs_hunt_session__shots(handle),
    hits: core.mncs_hunt_session__hits(handle),
    combo: core.mncs_hunt_session__combo(handle),
    misses: core.mncs_hunt_session__misses(handle),
    protectedHits: core.mncs_hunt_session__protected__hits(handle),
    nonTargetHits: core.mncs_hunt_session__other(handle),
    score: Number(core.mncs_hunt_session__score(handle)),
  } as const;
}
export type RoundState = ReturnType<typeof snapshot>;

function transact<T>(operation: () => T): T {
  try {
    return operation();
  } finally {
    core.mncs_host_buffer_reset();
  }
}

function restore(s: RoundState) {
  return core.mncs_hunt_session__restore(
    s.ammo,
    s.reloadsRemaining === 'unlimited' ? -1 : s.reloadsRemaining,
    s.shots,
    s.hits,
    s.combo,
    s.misses,
    s.protectedHits,
    s.nonTargetHits,
    BigInt(s.score),
  );
}

export function startRound(ammo: number, reserve: number | 'unlimited') {
  return transact(() =>
    snapshot(core.mncs_hunt_session__start(ammo, reserve === 'unlimited' ? -1 : reserve)),
  );
}

export function replenish(state: RoundState, capacity: number) {
  return transact(() => snapshot(core.mncs_hunt_session__replenish(restore(state), capacity)));
}

const outcomes = {
  miss: tags.Outcome.Miss,
  protected: tags.Outcome.Protected,
  other: tags.Outcome.Other,
  target: tags.Outcome.Target,
} as const;
export function recordShot(state: RoundState, outcome: keyof typeof outcomes, value: number) {
  return transact(() =>
    snapshot(core.mncs_hunt_session__apply(restore(state), outcomes[outcome], BigInt(value))),
  );
}

export function finalScore(
  state: RoundState,
  accuracy: number,
  minimum: number,
  bonus: number,
  objective: boolean,
  timeBonus: number,
) {
  return transact(() =>
    Number(
      core.mncs_hunt_session__total(
        restore(state),
        accuracy,
        minimum,
        BigInt(bonus),
        Number(objective),
        BigInt(timeBonus),
      ),
    ),
  );
}

export const cover = {
  phase: core.mncs_hunt_cover__phase,
  ready: core.mncs_hunt_cover__ready,
  signal: core.mncs_hunt_cover__signal,
  release: core.mncs_hunt_cover__release,
  schedule: core.mncs_hunt_cover__schedule,
  lookalike: core.mncs_hunt_cover__lookalike,
  count: core.mncs_hunt_cover__count,
  visible: core.mncs_hunt_cover__visible,
  weight: core.mncs_hunt_cover__weight,
};

export function flushDelay(distance: number, radius: number, reaction: number, flock: boolean) {
  const delay = core.mncs_hunt_core__delay(distance, radius, reaction, Number(flock));
  return delay < 0 ? undefined : Math.round(delay);
}
export const cruise = core.mncs_hunt_core__cruise;
export function aimAxis(
  position: number,
  extent: number,
  negative: boolean | undefined,
  positive: boolean | undefined,
  sensitivity: number,
  delta: number,
) {
  return core.mncs_hunt_core__aim(
    position,
    extent,
    Number(!!negative),
    Number(!!positive),
    sensitivity,
    delta,
  );
}

export function tick(seconds: number, delta: number, endless: boolean, announced: boolean) {
  const left = core.mncs_hunt_rules__remaining(seconds, delta, Number(endless));
  const flags = core.mncs_hunt_rules__timer(left, Number(endless), Number(announced));
  return { left, warn: Boolean(flags & 1), expired: Boolean(flags & 2) };
}

export const projection = core.mncs_engine_math_picking__projection;
export const rayCrosses = core.mncs_engine_math_picking__crosses;
export const interpolateAxis = core.mncs_engine_math_picking__interpolate;
export const placement = core.mncs_hunt_birds__placement;

export const campaignRules = {
  unlocked: core.mncs_hunt_rules__unlocked,
  complete: core.mncs_hunt_rules__complete,
  pending: core.mncs_hunt_rules__pending,
  better: core.mncs_hunt_rules__better,
  ranks: tags.Rating,
};
export const flock = {
  shapes: tags.Formation,
  offsetX: core.mncs_hunt_core__offsetx,
  offsetY: core.mncs_hunt_core__offsety,
  stratified: core.mncs_hunt_core__stratified,
};
export const heading = core.mncs_hunt_core__heading;
export const pitchAngle = core.mncs_hunt_core__pitch;

export const birds = {
  actions: tags.Action,
  action: core.mncs_hunt_birds__action,
  orient: core.mncs_hunt_birds__orient,
  descend: core.mncs_hunt_birds__descend,
  approach: core.mncs_hunt_birds__approach,
  escalation: core.mncs_hunt_birds__escalation,
  spawn: core.mncs_hunt_birds__spawn,
};
