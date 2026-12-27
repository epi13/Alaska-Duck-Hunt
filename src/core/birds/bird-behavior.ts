import { motion, flushDelay, cruise, targetable, altitudeCorrection, horizontal, vertical, launchx, launchy } from '../hunt';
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
  return flushDelay(distance, plan.disturbanceRadius, plan.reactionDelayMs, false);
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
  const beatMs = motion.beat(plan.idleDelay ?? 0, Number(plan.flightProfile === 'dartingFlight'));
  const phase = (elapsedMs + plan.glideTimingOffsetMs) % (beatMs + plan.glideDurationMs);
  const gliding = Boolean(motion.glide(phase, beatMs, correction, plan.climbRate));
  return { x: velocity.x, y: cruise(y, height, velocity.y, correction, Number(gliding)), gliding };
}

export function flockAlarmDelay(plan: BirdPlan, distance: number) {
  return flushDelay(distance, plan.disturbanceRadius, plan.reactionDelayMs, true);
}
