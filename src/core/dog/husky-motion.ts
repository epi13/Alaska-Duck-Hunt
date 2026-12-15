export type HuskyMotionState =
  | 'idle'
  | 'sniff'
  | 'searchWalk'
  | 'searchTrot'
  | 'run'
  | 'slowCautious'
  | 'alert'
  | 'lookHiddenBird'
  | 'boundCover'
  | 'flushReaction'
  | 'stopWatch'
  | 'celebrate'
  | 'turnTransition';

export interface HuskyMotionPhase {
  readonly state: HuskyMotionState;
  readonly speedFactor: number;
}

const patrolPhases = [
  { durationMs: 500, state: 'idle', speedFactor: 0 },
  { durationMs: 750, state: 'sniff', speedFactor: 0.3 },
  { durationMs: 3_200, state: 'searchWalk', speedFactor: 0.78 },
  { durationMs: 3_600, state: 'searchTrot', speedFactor: 1 },
  { durationMs: 800, state: 'slowCautious', speedFactor: 0.48 },
  { durationMs: 450, state: 'alert', speedFactor: 0 },
  { durationMs: 500, state: 'lookHiddenBird', speedFactor: 0 },
] as const satisfies readonly ({ readonly durationMs: number } & HuskyMotionPhase)[];

const patrolDuration = patrolPhases.reduce((sum, phase) => sum + phase.durationMs, 0);

export function huskyPatrolMotion(nowMs: number, phaseOffsetMs: number): HuskyMotionPhase {
  let elapsed = ((nowMs + phaseOffsetMs) % patrolDuration + patrolDuration) % patrolDuration;
  for (const phase of patrolPhases) {
    if (elapsed < phase.durationMs) return phase;
    elapsed -= phase.durationMs;
  }
  return patrolPhases[2];
}

export function huskyFlushMotion(elapsedMs: number): HuskyMotionPhase | undefined {
  if (elapsedMs < 0) return undefined;
  if (elapsedMs < 280) return { state: 'boundCover', speedFactor: 1.25 };
  if (elapsedMs < 540) return { state: 'flushReaction', speedFactor: 0 };
  if (elapsedMs < 900) return { state: 'stopWatch', speedFactor: 0 };
  if (elapsedMs < 1_300) return { state: 'run', speedFactor: 1.35 };
  return undefined;
}

export function huskyBoundLift(elapsedMs: number, reducedMotion: boolean): number {
  if (reducedMotion || elapsedMs < 0 || elapsedMs >= 280) return 0;
  return Math.sin((elapsedMs / 280) * Math.PI) * 18;
}

export type HuskySearchStyle = 'quartering' | 'direct' | 'methodical' | 'shoreWatch';

export interface HuskySearchPlan {
  readonly style: HuskySearchStyle;
  readonly pace: number;
  readonly approachRange: number;
  readonly inspectionAt: number;
  readonly inspectionLength: number;
  readonly response: 'sniff' | 'alert';
}

export function huskySearchPlan(cue: 'scent' | 'water', variation: number): HuskySearchPlan {
  const phase = Math.min(.999, Math.max(0, variation));
  if (cue === 'water') return {
    style: 'shoreWatch', pace: .24, approachRange: .1,
    inspectionAt: 220, inspectionLength: 0, response: 'alert',
  };
  if (phase < .33) return {
    style: 'quartering', pace: .33, approachRange: .108,
    inspectionAt: 270 + phase * 260, inspectionLength: 190, response: 'sniff',
  };
  if (phase < .67) return {
    style: 'direct', pace: .36, approachRange: .084,
    inspectionAt: 0, inspectionLength: 0, response: 'alert',
  };
  return {
    style: 'methodical', pace: .30, approachRange: .132,
    inspectionAt: 390, inspectionLength: 230, response: 'sniff',
  };
}

export function huskySearchMotion(
  plan: HuskySearchPlan,
  phase: 'searching' | 'signalling' | 'flushing' | 'watching',
  elapsedMs: number,
  distance: number,
): HuskyMotionPhase {
  const sea = plan.style === 'shoreWatch';
  if (phase === 'signalling') return { state: sea ? 'lookHiddenBird' : plan.response, speedFactor: 0 };
  if (phase === 'flushing') return { state: sea ? 'stopWatch' : 'flushReaction', speedFactor: 0 };
  if (phase === 'watching') return { state: sea || elapsedMs < 950 ? 'stopWatch' : 'lookHiddenBird', speedFactor: 0 };
  if (distance < .024) return { state: sea ? 'stopWatch' : 'sniff', speedFactor: 0 };
  if (elapsedMs >= plan.inspectionAt && elapsedMs < plan.inspectionAt + plan.inspectionLength) {
    return { state: 'sniff', speedFactor: 0 };
  }
  if (distance < plan.approachRange) return { state: 'slowCautious', speedFactor: .15 };
  return { state: sea || plan.style === 'methodical' ? 'searchWalk' : 'searchTrot', speedFactor: plan.pace };
}

/** Approach velocity continuously. Never overshoot the mapped path goal. */
export function stepHuskyToward(distance: number, velocity: number, targetSpeed: number, deltaSeconds: number) {
  if (Math.abs(distance) < 1e-6) return { delta: 0, velocity: 0 };
  const direction = Math.sign(distance);
  const speed = Math.max(0, velocity * direction);
  const dt = Math.min(.075, Math.max(0, deltaSeconds));
  const gain = 1 - Math.exp(-17 * dt);
  const next = speed + (targetSpeed - speed) * gain;
  const delta = Math.min(Math.abs(distance), (speed + next) * .5 * dt);
  return { delta: direction * delta, velocity: delta >= Math.abs(distance) ? 0 : direction * next };
}
