import { flockShape, flockMember, leaderPlan, leaderDraws } from '../hunt';
import type { SeededRandom } from '../rng';
import { BIRD_STATES, type BirdState } from './bird-state';
import { birdPlacementCompatibility, type BirdFamily } from './bird-placement';

export type BirdSurface =
  | 'openWater'
  | 'shallowWater'
  | 'mudflat'
  | 'shoreline'
  | 'marshGrass'
  | 'tallGrass'
  | 'tundraGround'
  | 'snowGround'
  | 'forestFloor'
  | 'lowBranch'
  | 'rockyCoast'
  | 'riverEdge';

export type FlightProfile =
  | 'directFlight'
  | 'dartingFlight'
  | 'lowCoastalFlight'
  | 'heavyMarineFlight'
  | 'gooseFormationFlight'
  | 'shortFlushFlight'
  | 'craneFlight'
  | 'circlingReturn'
  | 'localRelocation';

export type Formation = 'single' | 'pair' | 'cluster' | 'line' | 'vee' | 'wave';
export type BiologicalVariantPolicy = 'independent' | 'flock-consistent' | 'mixed-required';
export type IndividualVisualVariant = 'natural' | 'alternate';
export type PosePreference = 'primary' | 'alternate';

export type TakeoffStyle =
  'verticalLaunch' | 'shortPatter' | 'longWaterRun' | 'heavyRun' | 'explosiveFlush';

export interface BirdPlanProfile {
  takeoffStyle: TakeoffStyle;
  glideDurationMs: readonly [number, number];
  speciesId: string;
  family: BirdFamily;
  variants: readonly string[];
  surfaces: readonly BirdSurface[];
  initialStates: readonly BirdState[];
  flightProfile: FlightProfile;
  speed: readonly [number, number];
  acceleration: number;
  climbRate: readonly [number, number];
  preferredAltitude: readonly [number, number];
  maximumTurnRate: number;
  flightDurationMs: readonly [number, number];
  reactionDelayMs: readonly [number, number];
  alertDurationMs: readonly [number, number];
  disturbanceRadius: readonly [number, number];
  flockSize: readonly [number, number];
  formation: readonly Formation[];
  formationSpacing: readonly [number, number];
  biologicalVariantPolicy: BiologicalVariantPolicy;
  individualScale: readonly [number, number];
  animationRateMultiplier: readonly [number, number];
  speedOffsetRatio: readonly [number, number];
  reactionOffsetMs: readonly [number, number];
  glideTimingOffsetMs: readonly [number, number];
  localPathOffset: readonly [number, number];
  landingProbability: number;
  returnProbability: number;
  revealBeforeFlush: boolean;
  revealDurationMs?: readonly [number, number];
}

export interface BirdPlan {
  flockId: number;
  takeoffStyle: TakeoffStyle;
  glideDurationMs: number;
  speciesId: string;
  biologicalVariant: string;
  individualVisualSeed: number;
  individualVisualVariant: IndividualVisualVariant;
  scaleMultiplier: number;
  animationPhase: number;
  animationRateMultiplier: number;
  idleDelay?: number;
  preferredIdleAnimation?: BirdState;
  posePreference: PosePreference;
  surface: BirdSurface;
  initialState: BirdState;
  flightProfile: FlightProfile;
  speed: number;
  acceleration: number;
  climbRate: number;
  preferredAltitude: number;
  maximumTurnRate: number;
  flightDurationMs: number;
  reactionDelayMs: number;
  alertDurationMs: number;
  disturbanceRadius: number;
  flockSize: number;
  formation: Formation;
  formationSpacing: number;
  willLand: boolean;
  willReturn: boolean;
  revealBeforeFlush: boolean;
  revealDurationMs: number;
  direction: -1 | 1;
  idleDirection: -1 | 1;
  movementPhase: number;
  speedOffset: number;
  reactionOffsetMs: number;
  glideTimingOffsetMs: number;
  localPathOffset: number;
  formationOffsetX: number;
  formationOffsetY: number;
}

export function createBirdPlan(
  profile: BirdPlanProfile,
  rng: SeededRandom,
  allowAirborneStart = false,
): BirdPlan {
  const pairs = profile.surfaces.flatMap((surface) =>
    profile.initialStates
      .filter(
        (state) =>
          birdPlacementCompatibility(
            profile.speciesId,
            profile.family,
            state,
            surface,
            allowAirborneStart,
          ).compatible,
      )
      .map((state) => ({ surface, state })),
  );
  if (!pairs.length)
    throw new RangeError(`${profile.speciesId} has no compatible initial state and surface.`);
  const { surface, state: initialState } = rng.pick(pairs);
  const sampledBiologicalVariant = rng.pick(profile.variants);
  const biologicalVariant =
    profile.speciesId === 'ptarmigan'
      ? surface === 'snowGround'
        ? 'winter'
        : 'summer'
      : sampledBiologicalVariant;
  if (!profile.formation.length) throw new RangeError('Cannot pick from an empty collection');
  const [low, high] = profile.flockSize;
  if (
    !Number.isInteger(low) ||
    !Number.isInteger(high) ||
    low < 0 ||
    high < low ||
    high > 2147483647
  )
    throw new RangeError('Expected a nonnegative 32-bit flock size range');
  const flockSeed = rng.forkSeed('flock');
  const glideSeed = rng.forkSeed('glide');
  const sampled = leaderPlan(profile, rng.reserve(leaderDraws()), flockSeed, glideSeed);
  return {
    flockId: sampled.flockId,
    takeoffStyle: profile.takeoffStyle,
    glideDurationMs: sampled.glideDurationMs,
    speciesId: profile.speciesId,
    biologicalVariant,
    individualVisualSeed: sampled.individualVisualSeed,
    individualVisualVariant: 'natural',
    scaleMultiplier: 1,
    animationPhase: 0,
    animationRateMultiplier: 1,
    posePreference: 'primary',
    surface,
    initialState,
    flightProfile: profile.flightProfile,
    speed: sampled.speed,
    acceleration: profile.acceleration,
    climbRate: sampled.climbRate,
    preferredAltitude: sampled.preferredAltitude,
    maximumTurnRate: profile.maximumTurnRate,
    flightDurationMs: sampled.flightDurationMs,
    reactionDelayMs: sampled.reactionDelayMs,
    alertDurationMs: sampled.alertDurationMs,
    disturbanceRadius: sampled.disturbanceRadius,
    flockSize: sampled.flockSize,
    formation: sampled.formation,
    formationSpacing: sampled.formationSpacing,
    willLand: sampled.willLand,
    willReturn: sampled.willReturn,
    revealBeforeFlush: profile.revealBeforeFlush,
    revealDurationMs: sampled.revealDurationMs,
    direction: sampled.direction,
    idleDirection: sampled.idleDirection,
    movementPhase: sampled.movementPhase,
    speedOffset: 0,
    reactionOffsetMs: 0,
    glideTimingOffsetMs: 0,
    localPathOffset: 0,
    formationOffsetX: 0,
    formationOffsetY: 0,
  };
}

export function initialStatesForSurface(
  surface: BirdSurface,
  states: readonly BirdState[],
  speciesId = 'mallard',
  family: BirdFamily = 'dabbler',
): readonly BirdState[] {
  return states.filter(
    (state) => birdPlacementCompatibility(speciesId, family, state, surface).compatible,
  );
}

export function createFlockPlans(profile: BirdPlanProfile, rng: SeededRandom, cap = 8): BirdPlan[] {
  if (cap <= 0) return [];
  const leader = createBirdPlan(profile, rng);
  const count = Math.min(cap, leader.flockSize);
  const formation = flockShape(leader.formation, count);
  const flockVisualSeed = rng.int(1, 2_147_483_647);
  const state = BIRD_STATES.indexOf(leader.initialState);
  return Array.from({ length: count }, (_, index) => {
    const seed = rng.forkSeed(`flock-${flockVisualSeed}-member-${index}`);
    const { idleTag, ...member } = flockMember(
      profile,
      leader,
      formation,
      count,
      index,
      seed,
      flockVisualSeed,
      state,
    );
    return {
      ...leader,
      formation,
      flockSize: count,
      ...member,
      preferredIdleAnimation: BIRD_STATES[idleTag],
    };
  });
}
