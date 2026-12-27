import type { CoverPhase } from '../campaign/cover-encounter';
import { dog, boundLift, flushPhase } from '../hunt';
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

const poses: Record<number, HuskyMotionState> = {
  [dog.poses.Idle]: 'idle',
  [dog.poses.Sniff]: 'sniff',
  [dog.poses.Walk]: 'searchWalk',
  [dog.poses.Trot]: 'searchTrot',
  [dog.poses.Cautious]: 'slowCautious',
  [dog.poses.Alert]: 'alert',
  [dog.poses.Look]: 'lookHiddenBird',
  [dog.poses.Watch]: 'stopWatch',
  [dog.poses.React]: 'flushReaction',
};
const phases: Record<CoverPhase, number> = {
  searching: dog.phases.Searching,
  signalling: dog.phases.Signalling,
  flushing: dog.phases.Flushing,
  watching: dog.phases.Watching,
};

export const patrolDuration = dog.cycle;
export const patrolStep = dog.walk;
export function huskyPatrolMotion(
  nowMs: number,
  phaseOffsetMs: number,
): HuskyMotionPhase & { readonly durationMs: number } {
  const elapsed = (((nowMs + phaseOffsetMs) % patrolDuration) + patrolDuration) % patrolDuration;
  const pose = dog.patrol(elapsed);
  return { durationMs: dog.dwell(pose), state: poses[pose]!, speedFactor: dog.pace(pose) };
}

export function seekCover(
  progress: number,
  goal: number,
  direction: -1 | 1,
  facingDelta: number,
  deltaMs: number,
  phase: CoverPhase,
  water: boolean,
) {
  const step = dog.seek(progress, goal, direction, facingDelta, deltaMs, phases[phase], water);
  return {
    progress: step.progress,
    direction: step.direction,
    near: step.near,
    state: poses[step.pose]!,
  };
}

const flushPhases: readonly (HuskyMotionPhase | undefined)[] = [
  undefined,
  { state: 'boundCover', speedFactor: 1.25 },
  { state: 'flushReaction', speedFactor: 0 },
  { state: 'stopWatch', speedFactor: 0 },
  { state: 'run', speedFactor: 1.35 },
];

export function huskyFlushMotion(elapsedMs: number): HuskyMotionPhase | undefined {
  return flushPhases[flushPhase(elapsedMs)];
}

export const huskyBoundLift = boundLift;
