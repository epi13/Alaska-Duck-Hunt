import { targetable, altitudeCorrection, horizontal, vertical, launchx, launchy } from '../hunt';
import type { BirdPlan, TakeoffStyle } from './bird-plan';
import { BIRD_STATES, type BirdState } from './bird-state';

export interface Disturbance {
  dogX: number;
  dogY: number;
  birdX: number;
  birdY: number;
  nowMs: number;
}

export function disturbanceDelay(plan: BirdPlan, event: Disturbance): number | undefined {
  const distance = Math.hypot(event.birdX - event.dogX, event.birdY - event.dogY);
  if (distance > plan.disturbanceRadius) return undefined;
  const proximity = 1 - distance / plan.disturbanceRadius;
  return Math.max(0, Math.round(plan.reactionDelayMs * (1 - proximity * 0.45)));
}

export function isTargetableState(state: BirdState, occlusion: number): boolean {
  return Boolean(targetable(BIRD_STATES.indexOf(state), occlusion));
}

export interface FlightVector {
  x: number;
  y: number;
}

const profiles: Record<BirdPlan['flightProfile'], bigint> = {
  directFlight: 0n, dartingFlight: 1n, lowCoastalFlight: 2n,
  heavyMarineFlight: 3n, gooseFormationFlight: 4n, shortFlushFlight: 5n,
  craneFlight: 6n, circlingReturn: 7n, localRelocation: 8n,
};

export function flightVector(plan: BirdPlan, elapsedMs: number): FlightVector {
  const t = Math.max(0, elapsedMs + plan.glideTimingOffsetMs) / 1_000;
  const profile = profiles[plan.flightProfile];
  return {
    x: horizontal(profile, t, plan.direction, plan.speed, plan.acceleration),
    y: vertical(profile, t, elapsedMs, plan.movementPhase, plan.localPathOffset, plan.climbRate),
  };
}

interface Launch {
  windup: number;
  duration: number;
  run: number;
  lift: number;
}

// Seconds spent building horizontal speed differ from the burst of lift.
// Values are ratios of the individual bird's seeded cruise and climb speeds.
export const launches: Readonly<Record<TakeoffStyle, Launch>> = {
  verticalLaunch: { windup: 240, duration: 420, run: 0.16, lift: 1.24 },
  shortPatter: { windup: 330, duration: 510, run: 0.38, lift: 0.72 },
  longWaterRun: { windup: 470, duration: 780, run: 0.56, lift: 0.53 },
  heavyRun: { windup: 600, duration: 840, run: 0.40, lift: 0.72 },
  explosiveFlush: { windup: 145, duration: 330, run: 0.32, lift: 1.60 },
};

export function launchVector(plan: BirdPlan, elapsedMs: number): FlightVector {
  const launch = launches[plan.takeoffStyle];
  const progress = Math.min(1, elapsedMs / launch.duration);
  return {
    x: launchx(plan.direction * plan.speed, launch.run, progress),
    y: launchy(plan.climbRate, launch.lift, launch.run, progress),
  };
}

export function cruiseMotion(plan: BirdPlan, elapsedMs: number, y: number, height: number) {
  const velocity = flightVector(plan, elapsedMs);
  // Altitude is measured up from the ground, not down from the canvas top.
  const correction = altitudeCorrection(y, height, plan.preferredAltitude, plan.formationOffsetY, plan.climbRate);
  const beatMs = 930 + (plan.idleDelay ?? 0) * 2 + (plan.flightProfile === 'dartingFlight' ? 460 : 0);
  const phase = (elapsedMs + plan.glideTimingOffsetMs) % (beatMs + plan.glideDurationMs);
  const gliding = phase >= beatMs && correction > -0.85 * plan.climbRate;
  const vy = velocity.y + correction * 0.78 + (gliding ? 13 : 0);
  return {
    x: velocity.x,
    y: y < height * 0.12 ? Math.max(24, vy) : y > height * 0.84 ? Math.min(-24, vy) : vy,
    gliding,
  };
}

export function flockAlarmDelay(plan: BirdPlan, distance: number) {
  if (distance > plan.disturbanceRadius * 2) return undefined;
  return Math.round(80 + distance * 0.65 + plan.reactionDelayMs * 0.55);
}
