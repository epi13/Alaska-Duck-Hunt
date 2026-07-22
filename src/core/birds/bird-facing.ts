import type { BirdState } from './bird-state';

export type CanonicalFacing = 'left' | 'right';
export type BirdFacing = CanonicalFacing;
export type FacingDirection = -1 | 1;

export interface VelocityFacingState {
  readonly facing: BirdFacing;
  readonly candidateFacing?: BirdFacing;
  readonly candidateMs: number;
}

export interface VelocityFacingOptions {
  readonly deadZone: number;
  readonly switchThreshold: number;
  readonly confirmationMs: number;
}

export const DEFAULT_VELOCITY_FACING_OPTIONS: VelocityFacingOptions = {
  deadZone: 6,
  switchThreshold: 14,
  confirmationMs: 70,
};

const velocityOrientedStates = new Set<BirdState>([
  'foraging', 'walking', 'swimming', 'diving', 'preTakeoff', 'takeoff', 'flying', 'distant',
  'banking', 'climbing', 'descending', 'landing', 'settled', 'returning',
]);

/** True when a canonically illustrated sprite needs mirroring to face a direction. */
export function shouldFlipSprite(canonicalFacing: CanonicalFacing, direction: FacingDirection | BirdFacing): boolean {
  const facing = typeof direction === 'number' ? (direction < 0 ? 'left' : 'right') : direction;
  return canonicalFacing !== facing;
}

export function createVelocityFacing(facing: BirdFacing): VelocityFacingState {
  return { facing, candidateMs: 0 };
}

/** Pure velocity hysteresis. Near-zero motion retains the previous readable facing. */
export function updateVelocityFacing(
  previous: VelocityFacingState,
  horizontalVelocity: number,
  state: BirdState,
  deltaMs: number,
  options: VelocityFacingOptions = DEFAULT_VELOCITY_FACING_OPTIONS,
): VelocityFacingState {
  if (!velocityOrientedStates.has(state) || !Number.isFinite(horizontalVelocity) || Math.abs(horizontalVelocity) <= options.deadZone) {
    return { facing: previous.facing, candidateMs: 0 };
  }
  const desired: BirdFacing = horizontalVelocity < 0 ? 'left' : 'right';
  if (desired === previous.facing) return { facing: previous.facing, candidateMs: 0 };
  if (Math.abs(horizontalVelocity) < options.switchThreshold) return { facing: previous.facing, candidateMs: 0 };
  const candidateMs = previous.candidateFacing === desired
    ? previous.candidateMs + Math.max(0, deltaMs)
    : Math.max(0, deltaMs);
  if (candidateMs < options.confirmationMs) return { facing: previous.facing, candidateFacing: desired, candidateMs };
  return { facing: desired, candidateMs: 0 };
}
