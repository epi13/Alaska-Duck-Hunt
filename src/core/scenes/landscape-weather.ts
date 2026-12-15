import { hashSeed } from '../rng';
import type { NormalizedPoint } from './scene-map';

export interface Breeze {
  readonly direction: -1 | 1;
  readonly exposure: number;
  readonly seconds: number;
  readonly travel: number;
}

export interface CoverRustle {
  readonly id: string;
  readonly point: NormalizedPoint;
  readonly cue: 'scent' | 'water';
  readonly intensity: number;
}

export type Foliage = 'blade' | 'leaf' | 'twig' | 'crown';

const material = {
  blade: { bend: 0.94, breath: 0.1, frequency: 5, stiffness: 0.73 },
  leaf: { bend: 0.56, breath: 0.15, frequency: 9, stiffness: 0.84 },
  twig: { bend: 0.37, breath: 0.085, frequency: 4, stiffness: 0.93 },
  crown: { bend: 0.18, breath: 0.045, frequency: 3, stiffness: 0.96 },
} as const;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
function random(seed: string) {
  // Avalanche adjacent packet indices so adjacent gusts don't share strength.
  let word = hashSeed(seed);
  word = Math.imul(word ^ (word >>> 16), 0x21f0aaad);
  word = Math.imul(word ^ (word >>> 15), 0x735a2d97);
  return ((word ^ (word >>> 15)) >>> 0) / 0x1_0000_0000;
}
const ease = (t: number) => t * t * (3 - 2 * t);

/** A rolling packet in plate coordinates. It reaches nearby plants in order,
 * and repeats neither its strength nor its interval on a short animation loop. */
export function windAt(breeze: Breeze, seed: string, point: NormalizedPoint, seconds: number) {
  const upwind = breeze.direction > 0 ? point.x : 1 - point.x;
  const t = seconds / breeze.seconds - upwind * breeze.travel - point.y * 0.26;
  const index = Math.floor(t);
  const u = t - index;
  const slow = random(seed + ':gust:' + index);
  const following = random(seed + ':gust:' + (index + 1));
  const swell = slow + (following - slow) * ease(u);
  const pulse = Math.sin(Math.PI * u) ** 2 * (0.3 + 0.7 * slow);
  const curl = Math.sin(t * 7.05 + point.y * 3.1) * 0.16;
  return (
    breeze.direction *
    breeze.exposure *
    (0.65 + point.y * 0.35) *
    (0.1 + swell * 0.27 + pulse * 0.81 + curl)
  );
}

/** Root remains planted. Wind has a prevailing direction; a near-leaf
 * flutter and a brief, damped recoil around disturbance add the irregularity. */
export function foliageDeflection(
  type: Foliage,
  wind: number,
  response: number,
  phase: number,
  seconds: number,
  tap = 0,
) {
  const p = material[type];
  const flutter =
    p.breath * Math.sin(seconds * p.frequency + phase) * (0.28 + 0.5 * Math.abs(wind));
  return clamp((p.bend * wind + flutter) * response + tap * p.stiffness, -1, 1);
}

export function coverRecoil(
  rustle: CoverRustle | undefined,
  point: NormalizedPoint,
  focus: boolean,
) {
  if (!rustle || rustle.cue !== 'scent' || rustle.intensity <= 0) return 0;
  const distance = focus
    ? 0
    : Math.hypot(point.x - rustle.point.x, (point.y - rustle.point.y) * 0.66);
  const age = (1 - clamp(rustle.intensity, 0, 1)) * 2 - distance * 2.7;
  if (distance >= 0.105 || age <= 0) return 0;
  // Leaves nearest the pocket yield first; farther plants lag and recover quietly.
  const envelope = (1 - Math.exp(-age * 15)) * Math.exp(-age * 2.65);
  return (focus ? 1.17 : 0.75 * (1 - distance / 0.105)) * envelope * Math.sin(age * 18.5);
}

/** Horizontal displacements in source pixels: zero slope at the root. */
export function foliageRowShift(y: number, height: number, max: number, bend: number) {
  const flex = clamp((1 - y / Math.max(1, height - 1) - 0.145) / 0.855, 0, 1);
  return Math.round(max * bend * flex ** 1.85);
}

export function positiveCycle(t: number) {
  return t - Math.floor(t);
}
