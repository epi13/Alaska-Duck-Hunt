import type { BirdPlan, TakeoffStyle } from './bird-plan';
import type { BirdState } from './bird-state';
import type { FacingDirection } from './bird-facing';
import { createBirdRhythm, type BirdRhythm } from './bird-rhythm';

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

/** Ignore side-to-side jitter while an alarm source is effectively centered. */
export function awayFromDisturbance(birdX: number, cueX: number): FacingDirection | undefined {
  return Math.abs(birdX - cueX) < 12 ? undefined : birdX > cueX ? 1 : -1;
}

export function departureDirection(birdX: number, width: number, speed: number, preferred: FacingDirection): FacingDirection {
  // Never make an otherwise readable escape vanish instantly at a screen edge.
  const margin = Math.min(width * .28, speed * 1.2);
  return birdX < margin ? 1 : birdX > width - margin ? -1 : preferred;
}

export function isTargetableState(state: BirdState, occlusion: number): boolean {
  if (occlusion >= 0.72) return false;
  return !['concealed', 'revealing', 'hit', 'falling', 'escaped'].includes(state);
}

export interface FlightVector {
  x: number;
  y: number;
}

export function flightVector(plan: BirdPlan, elapsedMs: number, rhythm = createBirdRhythm(plan)): FlightVector {
  const t = Math.max(0, elapsedMs + plan.glideTimingOffsetMs) / 1_000;
  const direction = plan.direction;
  const pulse = 1 + .022 * Math.sin(elapsedMs / 1_000 * rhythm.pulseRate + rhythm.phase);
  const baseX = direction * (plan.speed + plan.acceleration * Math.min(2.5, t)) * pulse;
  const localPath = Math.sin(t * 1.35 + plan.movementPhase) * plan.localPathOffset;
  switch (plan.flightProfile) {
    case 'dartingFlight':
      return {
        x: baseX,
        y: -plan.climbRate * 0.35 + Math.sin(t * (4.7 + rhythm.sweep) + plan.movementPhase) * 95 * rhythm.sweep + localPath,
      };
    case 'lowCoastalFlight':
      return { x: baseX, y: Math.sin(t * 2.1 + plan.movementPhase) * 18 + localPath };
    case 'heavyMarineFlight':
      return { x: baseX * 0.88, y: -plan.climbRate * 0.18 + localPath };
    case 'gooseFormationFlight':
      return { x: baseX * 0.84, y: -plan.climbRate * 0.28 + Math.sin(t + plan.movementPhase) * 12 + localPath };
    case 'shortFlushFlight':
      return { x: baseX * 0.78, y: elapsedMs < 850 ? -plan.climbRate : plan.climbRate * 0.12 };
    case 'craneFlight':
      return { x: baseX * 0.62, y: -plan.climbRate * 0.22 + Math.sin(t * 0.8 + plan.movementPhase) * 16 + localPath };
    case 'circlingReturn':
      return { x: baseX * Math.cos(t * 0.7), y: Math.sin(t * 1.4 + plan.movementPhase) * 48 + localPath };
    case 'localRelocation':
      return { x: baseX * 0.55, y: elapsedMs < 600 ? -plan.climbRate * 0.85 : plan.climbRate * 0.28 };
    default:
      return { x: baseX, y: -plan.climbRate * 0.16 + Math.sin(t * 1.6 + plan.movementPhase) * 16 + localPath };
  }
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

export function launchVector(plan: BirdPlan, elapsedMs: number, rhythm = createBirdRhythm(plan)): FlightVector {
  const launch = launches[plan.takeoffStyle];
  const progress = Math.pow(Math.max(0, Math.min(1, elapsedMs / launch.duration)), rhythm.launchCurve);
  return {
    x: plan.direction * plan.speed * (launch.run + progress * (0.84 - launch.run)),
    y: -plan.climbRate * launch.lift * rhythm.lift * (launch.run >= 0.38 ? progress * 1.8 : 1 - progress * 0.36),
  };
}

export function cruiseMotion(plan: BirdPlan, elapsedMs: number, y: number, height: number, rhythm: BirdRhythm = createBirdRhythm(plan)) {
  const velocity = flightVector(plan, elapsedMs, rhythm);
  // Altitude is measured up from the ground, not down from the canvas top.
  const target = height * (0.84 - plan.preferredAltitude * 0.76 + plan.formationOffsetY);
  const correction = Math.max(-plan.climbRate, Math.min(plan.climbRate, (target - y) * 1.2));
  const cycleMs = rhythm.poweredMs + rhythm.glideMs;
  const phase = ((elapsedMs + plan.glideTimingOffsetMs) % cycleMs + cycleMs) % cycleMs;
  const banking = (plan.flightProfile === 'circlingReturn' && Math.abs(velocity.x) < plan.speed * .26)
    || (plan.flightProfile === 'dartingFlight' && velocity.y > 43);
  const gliding = !banking && phase >= rhythm.poweredMs && correction > -.85 * plan.climbRate;
  const vy = velocity.y + correction * .78 + (gliding ? 13 : 0);
  return {
    x: velocity.x,
    y: y < height * 0.12 ? Math.max(24, vy) : y > height * 0.84 ? Math.min(-24, vy) : vy,
    gliding,
    banking,
  };
}

export function flockAlarmDelay(plan: BirdPlan, distance: number) {
  if (distance > plan.disturbanceRadius * 2) return undefined;
  return Math.round(80 + distance * 0.65 + plan.reactionDelayMs * 0.55);
}
