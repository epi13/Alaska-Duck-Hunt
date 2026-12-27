import type { GameMode, RoundConfig, RoundPlayerOptions } from './modes/round-config';
import type { Weather } from './round-generator';
import type { BirdPlanProfile, BirdPlan, Formation } from './birds/bird-plan';
import type { PassRequirements, RoundResultStats } from './modes/round-config';
import {
  wasm,
  tags,
  type HuntExports,
  type MotionStepHandle,
  type RoundHandle,
} from './hunt.generated';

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
  separated: core.mncs_hunt_cover__separated,
  partnerY: core.mncs_hunt_cover__partner__y,
  partnerX: core.mncs_hunt_cover__partner__x,
  speedScale: core.mncs_hunt_cover__speed__scale,
  responses: tags.Response,
  retries: tags.Retry,
  phases: tags.Phase,
  open: core.mncs_hunt_cover__open,
  observe: core.mncs_hunt_cover__observe,
  respond: core.mncs_hunt_cover__respond,
  stagger: core.mncs_hunt_cover__stagger,
  following: core.mncs_hunt_cover__following,
  retry: core.mncs_hunt_cover__retry,
  cancel: core.mncs_hunt_cover__cancel,
  intensity: core.mncs_hunt_cover__intensity,
  group: core.mncs_hunt_cover__group,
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
const shapes = {
  single: tags.Formation.Single,
  pair: tags.Formation.Pair,
  cluster: tags.Formation.Cluster,
  line: tags.Formation.Line,
  vee: tags.Formation.Vee,
  wave: tags.Formation.Wave,
} satisfies Record<Formation, number>;
const formations = Object.keys(shapes) as Formation[];
const policies = {
  independent: tags.Policy.Independent,
  'mixed-required': tags.Policy.Mixed,
  'flock-consistent': tags.Policy.Consistent,
};

export function flockShape(requested: Formation, count: number) {
  const tag = core.mncs_hunt_flock__formation(shapes[requested], count);
  return formations.find((name) => shapes[name] === tag)!;
}

export function flockMember(
  profile: BirdPlanProfile,
  leader: BirdPlan,
  formation: Formation,
  count: number,
  index: number,
  seed: number,
  treatment: number,
  initialState: number,
) {
  return transact(() => {
    const m = core.mncs_hunt_flock__plan(
      BigInt(seed),
      BigInt(treatment),
      index,
      count,
      shapes[formation],
      policies[profile.biologicalVariantPolicy],
      profile.variants.length,
      leader.formationSpacing,
      leader.speed,
      leader.movementPhase,
      leader.idleDirection,
      ...profile.individualScale,
      ...profile.animationRateMultiplier,
      ...profile.speedOffsetRatio,
      ...profile.reactionOffsetMs,
      ...profile.glideTimingOffsetMs,
      ...profile.localPathOffset,
    );
    const variant = core.mncs_hunt_flock__variant(m);
    const speedOffset = core.mncs_hunt_flock__speed(m);
    const reactionOffsetMs = Math.round(core.mncs_hunt_flock__reaction(m));
    return {
      biologicalVariant:
        variant === -1
          ? leader.biologicalVariant
          : variant === -2
            ? (profile.variants.find((value) => value !== leader.biologicalVariant) ??
              leader.biologicalVariant)
            : profile.variants[variant]!,
      individualVisualSeed: Number(core.mncs_hunt_flock__seed(m)),
      individualVisualVariant: core.mncs_hunt_flock__alternate(m) ? 'alternate' : 'natural',
      scaleMultiplier: core.mncs_hunt_flock__scale(m),
      animationPhase: core.mncs_hunt_flock__phase(m),
      animationRateMultiplier: core.mncs_hunt_flock__rate(m),
      idleDelay: Math.round(core.mncs_hunt_flock__delay(m)),
      idleTag: core.mncs_hunt_flock__idle(initialState, index),
      posePreference: core.mncs_hunt_flock__pose(m) ? 'primary' : 'alternate',
      speed: leader.speed + speedOffset,
      speedOffset,
      reactionDelayMs: Math.max(0, leader.reactionDelayMs + reactionOffsetMs),
      reactionOffsetMs,
      glideTimingOffsetMs: Math.round(core.mncs_hunt_flock__glide(m)),
      localPathOffset: core.mncs_hunt_flock__path(m),
      movementPhase: core.mncs_hunt_flock__movement(m),
      idleDirection: core.mncs_hunt_flock__direction(m) as -1 | 1,
      formationOffsetX: core.mncs_hunt_flock__x(m),
      formationOffsetY: core.mncs_hunt_flock__y(m),
    } as const;
  });
}

export const heading = core.mncs_hunt_core__heading;
export const pitchAngle = core.mncs_hunt_core__pitch;

export const birds = {
  landingX: core.mncs_hunt_birds__landing__x,
  hiddenState: core.mncs_hunt_birds__hidden__state,
  alarm: core.mncs_hunt_birds__alarm,
  eligible: core.mncs_hunt_birds__eligible,
  exposed: core.mncs_hunt_birds__exposed,
  screened: core.mncs_hunt_birds__screened,
  actions: tags.Action,
  action: core.mncs_hunt_birds__action,
  orient: core.mncs_hunt_birds__orient,
  descend: core.mncs_hunt_birds__descend,
  approach: core.mncs_hunt_birds__approach,
  escalation: core.mncs_hunt_birds__escalation,
  spawn: core.mncs_hunt_birds__spawn,
};

export const leaderDraws = core.mncs_hunt_flock__leaderdraws;
export function leaderPlan(
  profile: BirdPlanProfile,
  counter: number,
  flock: number,
  glide: number,
) {
  const reveal = profile.revealDurationMs ?? ([900, 1300] as const);
  return transact(() => {
    const m = core.mncs_hunt_flock__leader(
      BigInt(counter),
      BigInt(flock),
      BigInt(glide),
      ...profile.glideDurationMs,
      ...profile.speed,
      ...profile.climbRate,
      ...profile.preferredAltitude,
      ...profile.flightDurationMs,
      ...profile.reactionDelayMs,
      ...profile.alertDurationMs,
      ...profile.disturbanceRadius,
      ...profile.flockSize,
      profile.formation.length,
      ...profile.formationSpacing,
      profile.landingProbability,
      profile.returnProbability,
      ...reveal,
    );
    return {
      flockId: Number(core.mncs_hunt_flock__leader__flock(m)),
      glideDurationMs: core.mncs_hunt_flock__leader__glide(m),
      individualVisualSeed: Number(core.mncs_hunt_flock__leader__visual(m)),
      speed: core.mncs_hunt_flock__leader__speed(m),
      climbRate: core.mncs_hunt_flock__leader__climb(m),
      preferredAltitude: core.mncs_hunt_flock__leader__altitude(m),
      flightDurationMs: Math.round(core.mncs_hunt_flock__leader__duration(m)),
      reactionDelayMs: Math.round(core.mncs_hunt_flock__leader__reaction(m)),
      alertDurationMs: Math.round(core.mncs_hunt_flock__leader__alert(m)),
      disturbanceRadius: core.mncs_hunt_flock__leader__radius(m),
      flockSize: core.mncs_hunt_flock__leader__size(m),
      formation: profile.formation[core.mncs_hunt_flock__leader__shape(m)]!,
      formationSpacing: core.mncs_hunt_flock__leader__spacing(m),
      willLand: Boolean(core.mncs_hunt_flock__leader__land(m)),
      willReturn: Boolean(core.mncs_hunt_flock__leader__returning(m)),
      revealDurationMs: Math.round(core.mncs_hunt_flock__leader__reveal(m)),
      direction: core.mncs_hunt_flock__leader__direction(m) as -1 | 1,
      idleDirection: core.mncs_hunt_flock__leader__idle(m) as -1 | 1,
      movementPhase: core.mncs_hunt_flock__leader__movement(m),
    };
  });
}

const modes: Record<GameMode, number> = {
  campaign: tags.Mode.Campaign,
  classic: tags.Mode.Classic,
  endless: tags.Mode.Endless,
  species: tags.Mode.Species,
  identification: tags.Mode.Identification,
  time: tags.Mode.Time,
  practice: tags.Mode.Practice,
  daily: tags.Mode.Daily,
  custom: tags.Mode.Custom,
};
const skies: Record<Weather, number> = {
  clear: tags.Weather.Clear,
  rain: tags.Weather.Rain,
  snow: tags.Weather.Snow,
  fog: tags.Weather.Fog,
  wind: tags.Weather.Wind,
};
export function configure(
  mode: GameMode,
  options: RoundPlayerOptions,
  weather: Weather,
  defaults: {
    magazineSize: number;
    flockCap: number;
    spawnCadenceMs: number;
    speedMultiplier: number;
  },
  habitat: { seconds: number; cadenceMs: number } | undefined,
  coverCap: number,
) {
  return transact(() => {
    const s = core.mncs_hunt_setup__configure(
      modes[mode],
      Number(options.durationSeconds != null),
      options.durationSeconds ?? 0,
      habitat?.seconds ?? 75,
      options.difficulty ?? 2,
      options.magazineSize ?? defaults.magazineSize,
      options.flockCap ?? defaults.flockCap,
      habitat ? coverCap : 30,
      habitat?.cadenceMs ?? defaults.spawnCadenceMs,
      defaults.speedMultiplier,
    );
    const endless = Boolean(core.mncs_hunt_setup__read__endless(s));
    return {
      endless,
      durationSeconds: endless ? null : core.mncs_hunt_setup__read__duration(s),
      magazineSize: core.mncs_hunt_setup__read__magazine(s),
      flockCap: core.mncs_hunt_setup__read__cap(s),
      spawnCadenceMs: Math.round(core.mncs_hunt_setup__read__cadence(s)),
      speedMultiplier:
        options.speedMultiplier ?? Number(core.mncs_hunt_setup__read__speed(s).toFixed(2)),
      visibility: core.mncs_hunt_setup__visibility(skies[weather] ?? tags.Weather.Clear),
      target: core.mncs_hunt_setup__read__target(s),
      other: core.mncs_hunt_setup__read__other(s),
      protected: core.mncs_hunt_setup__read__protected(s),
      lookalikes: core.mncs_hunt_setup__read__lookalikes(s),
    };
  });
}

export function invalidOptions(options: RoundPlayerOptions) {
  return core.mncs_hunt_setup__invalid(
    options.durationSeconds ?? 90,
    options.magazineSize ?? 5,
    options.flockCap ?? 12,
    options.difficulty ?? 2,
    options.speedMultiplier ?? 1,
  );
}

export const dog = {
  poses: tags.Pose,
  phases: tags.Phase,
  cycle: core.mncs_hunt_dog__cycle(),
  patrol: core.mncs_hunt_dog__patrol,
  pace: core.mncs_hunt_dog__pace,
  dwell: core.mncs_hunt_dog__dwell,
  walk(
    progress: number,
    heading: number,
    speed: number,
    delta: number,
    range: readonly [number, number],
  ) {
    return transact(() => {
      const step = core.mncs_hunt_dog__walk(progress, heading, speed, delta, ...range);
      return {
        progress: core.mncs_hunt_dog__position(step),
        direction: core.mncs_hunt_dog__facing(step) as 1 | -1,
      };
    });
  },
  seek(
    progress: number,
    goal: number,
    heading: number,
    facingDelta: number,
    delta: number,
    phase: number,
    water: boolean,
  ) {
    return transact(() => {
      const step = core.mncs_hunt_dog__seek(
        progress,
        goal,
        heading,
        facingDelta,
        delta,
        phase,
        Number(water),
      );
      return {
        progress: core.mncs_hunt_dog__position(step),
        direction: core.mncs_hunt_dog__facing(step) as 1 | -1,
        near: Boolean(core.mncs_hunt_dog__arrived(step)),
        pose: core.mncs_hunt_dog__animation(step),
      };
    });
  },
};

// A view packs the element count above a byte address. Both the input and
// the returned cursor live only until the current transaction finishes.
export function weightedIndex(items: readonly { weight: number }[], draw: () => number) {
  const capacity = 256;
  function weights(start: number) {
    const count = Math.min(capacity, items.length - start);
    const address = core.mncs_host_buffer(count * 8) & 0xffffffffn;
    const data = new DataView(core.memory.buffer, Number(address), count * 8);
    for (let i = 0; i < count; i++) data.setFloat64(i * 8, items[start + i]!.weight, true);
    return (BigInt(count) << 32n) | address;
  }
  let total = 0;
  for (let start = 0; start < items.length; start += capacity) {
    total = transact(() => core.mncs_hunt_selection__total(weights(start), total));
  }
  if (total <= 0) throw new RangeError('At least one positive weight is required');
  let remaining = draw() * total;
  for (let start = 0; start < items.length; start += capacity) {
    const index = transact(() => {
      const cursor = core.mncs_hunt_selection__scan(weights(start), remaining);
      remaining = core.mncs_hunt_selection__remaining(cursor);
      return core.mncs_hunt_selection__chosen(cursor);
    });
    if (index >= 0) return start + index;
  }
  return items.length - 1;
}

type ShotConfig = Pick<
  RoundConfig,
  'mode' | 'objective' | 'endless' | 'scoring' | 'passRequirements'
>;
type Contact = {
  protectedSpecies: boolean;
  protectedRole: boolean;
  target: boolean;
  points: number;
};

// Invoke after the weapon has accepted a shot. Copy the nested round before
// releasing the arena, including the full penalty even if score bottoms out.
export function resolveShot(state: RoundState, config: ShotConfig, contact?: Contact) {
  const { scoring, objective, passRequirements } = config;
  const limit = passRequirements.maxMistakes;
  return transact(() => {
    const shot = core.mncs_hunt_session__resolve(
      restore(state),
      Number(contact !== undefined),
      Number(contact?.protectedSpecies ?? false),
      Number(contact?.protectedRole ?? false),
      Number(contact?.target ?? false),
      contact?.points ?? 0,
      scoring.targetMultiplier,
      BigInt(scoring.missPenalty),
      BigInt(scoring.protectedPenalty),
      BigInt(scoring.nonTargetPenalty),
      modes[config.mode],
      Number(objective.kind === 'hits'),
      objective.target,
      Number(config.endless),
      Number(limit !== undefined),
      limit ?? 0,
    );
    const outcome = core.mncs_hunt_session__outcome(shot);
    const stop = core.mncs_hunt_session__stop(shot);
    return {
      state: snapshot(core.mncs_hunt_session__updated(shot)),
      amount: Number(core.mncs_hunt_session__amount(shot)),
      outcome:
        outcome === outcomes.target
          ? 'target'
          : outcome === outcomes.protected
            ? 'protected'
            : outcome === outcomes.other
              ? 'other'
              : 'miss',
      end:
        stop === tags.Stop.Objective
          ? 'objective'
          : stop === tags.Stop.Mistakes
            ? 'mistakes'
            : undefined,
    } as const;
  });
}

export const packing = {
  gap: core.mncs_hunt_flock__gap,
  edges: core.mncs_hunt_flock__edges,
  slotX: core.mncs_hunt_flock__slotx,
  slotY: core.mncs_hunt_flock__sloty,
  enough: core.mncs_hunt_flock__enough,
  fits: core.mncs_hunt_flock__fits,
  attempts: core.mncs_hunt_flock__attempts,
};

interface HitCandidate {
  readonly active: boolean;
  readonly targetable: boolean;
  readonly depth: number;
  readonly hitCenter: { x: number; y: number };
  containsHitPoint(x: number, y: number): boolean;
}

export function pickBird<T extends HitCandidate>(
  birds: readonly T[],
  x: number,
  y: number,
  assist: number,
) {
  let front: T | undefined;
  for (const bird of birds) {
    if (!bird.active || !bird.targetable) continue;
    const direct = bird.containsHitPoint(x, y);
    const center = !direct && assist > 0 ? bird.hitCenter : undefined;
    const distance = center ? Math.hypot(center.x - x, center.y - y) : 0;
    if (
      core.mncs_hunt_birds__prefer(
        bird.depth,
        Number(front !== undefined),
        front?.depth ?? 0,
        Number(direct),
        distance,
        assist,
      )
    )
      front = bird;
  }
  return front;
}

export function finishStats(
  state: RoundState,
  config: Pick<RoundConfig, 'passRequirements' | 'scoring'>,
  objective: boolean,
  left: number,
  elapsed: number,
): RoundResultStats {
  return transact(() => {
    const summary = core.mncs_hunt_session__finish(
      restore(state),
      config.passRequirements.minAccuracy,
      BigInt(config.scoring.accuracyBonus),
      Number(objective),
      left,
      config.scoring.timeBonusPerSecond,
      elapsed,
    );
    return {
      score: Number(core.mncs_hunt_session__result__score(summary)),
      hits: state.hits,
      shots: state.shots,
      accuracy: Number(core.mncs_hunt_session__accuracy(summary)),
      identificationAccuracy: Number(core.mncs_hunt_session__identification(summary)),
      protectedHits: state.protectedHits,
      nonTargetHits: state.nonTargetHits,
      misses: state.misses,
      elapsedSeconds: Number(core.mncs_hunt_session__elapsed(summary)),
    };
  });
}
function motionResult<Args extends number[]>(calculate: (...args: Args) => MotionStepHandle) {
  return (...args: Args) =>
    transact(() => {
      const step = calculate(...args);
      return {
        x: core.mncs_hunt_birds__step__x(step),
        y: core.mncs_hunt_birds__step__y(step),
        vx: core.mncs_hunt_birds__step__vx(step),
        vy: core.mncs_hunt_birds__step__vy(step),
        moving: Boolean(core.mncs_hunt_birds__moving(step)),
        cue: core.mncs_hunt_birds__cue(step),
      };
    });
}
export const motion = {
  kinds: tags.Movement,
  cues: tags.Cue,
  kind: core.mncs_hunt_birds__movement,
  surface: motionResult(core.mncs_hunt_birds__surface__step),
  landing: motionResult(core.mncs_hunt_birds__landing),
  drop: motionResult(core.mncs_hunt_birds__drop),
  airborne: motionResult(core.mncs_hunt_birds__airborne),
  integrate: motionResult(core.mncs_hunt_birds__integrate),
  surfaceBound: core.mncs_hunt_birds__surface__bound,
  retire: core.mncs_hunt_birds__retire,
  idle: core.mncs_hunt_birds__idle__state,
  repeat: core.mncs_hunt_birds__repeat__flight,
  departAt: core.mncs_hunt_birds__depart__at,
  beat: core.mncs_hunt_birds__beat,
  glide: core.mncs_hunt_birds__glide,
};
