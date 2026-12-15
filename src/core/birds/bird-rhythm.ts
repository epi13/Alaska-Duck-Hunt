import { SeededRandom } from '../rng';
import type { BirdPlan } from './bird-plan';

interface RhythmProfile {
  /** Relative length of a burst of powered flight and of the following coast. */
  burst: number;
  coast: number;
  /** Scales the existing darting-flight curve, not the average flight speed. */
  sweep: number;
  lift: number;
  idle: number;
}

const direct: RhythmProfile = { burst: 1, coast: 1, sweep: 1, lift: 1, idle: 1 };
const marine: RhythmProfile = { burst: 1.12, coast: .80, sweep: .6, lift: 1, idle: 1.1 };
const goose: RhythmProfile = { burst: 1.05, coast: 1.25, sweep: .72, lift: 1, idle: .95 };

/** Arcade motion cues for the existing species, not timings measured in the wild. */
const speciesRhythm: Readonly<Record<string, RhythmProfile>> = {
  mallard: direct,
  pintail: { ...direct, burst: .93, coast: 1.12, sweep: .70, lift: 1.06 },
  wigeon: { ...direct, burst: .86, coast: .87, sweep: .88, idle: .87 },
  teal: { ...direct, burst: 1.20, coast: .65, sweep: 1.04, idle: .80 },
  scaup: { ...marine, burst: 1.16, idle: .86 },
  goldeneye: { ...marine, burst: 1.05, coast: .74, idle: .83 },
  eider: { ...marine, coast: .91, lift: .92 },
  spectacled: { ...marine, burst: 1.20, coast: .84, lift: .98 },
  harlequin: { ...marine, burst: .94, coast: .79, lift: 1.05, idle: .84 },
  goose,
  'canada-goose': { ...goose, burst: 1.11, coast: 1.32, idle: 1.12 },
  'snow-goose': { ...goose, burst: .96, coast: 1.18 },
  brant: { ...goose, burst: 1.13, coast: .82, idle: .91 },
  crane: { ...direct, burst: .82, coast: 1.26, lift: .96, idle: 1.28 },
  grouse: { ...direct, burst: .72, coast: .99, lift: 1.09, idle: 1.10 },
  ptarmigan: { ...direct, burst: .82, coast: 1.16, lift: 1.02, idle: 1.13 },
};

export interface BirdRhythm {
  readonly poweredMs: number;
  readonly glideMs: number;
  readonly wingRate: number;
  readonly launchCurve: number;
  readonly lift: number;
  readonly phase: number;
  readonly pulseRate: number;
  readonly sweep: number;
  readonly idlePace: number;
  readonly colorValue: number;
  readonly minimumCueMs: number;
}

export function createBirdRhythm(plan: BirdPlan): BirdRhythm {
  // Independent from encounter/shuffle RNG: the same individual keeps its
  // cadence and palette across idle, flight, landing, and return.
  const rng = new SeededRandom(plan.individualVisualSeed).fork('bird-rhythm');
  const vary = (variance: number) => 1 + (rng.next() * 2 - 1) * variance;
  const profile = speciesRhythm[plan.speciesId] ?? direct;
  const longBurst = plan.flightProfile === 'dartingFlight' ? 400 : 0;
  return {
    poweredMs: Math.round((930 + (plan.idleDelay ?? 0) * 2 + longBurst) * profile.burst * vary(.15)),
    glideMs: Math.max(160, Math.round(plan.glideDurationMs * profile.coast * vary(.17))),
    wingRate: vary(.10),
    launchCurve: vary(.17),
    lift: profile.lift * vary(.045),
    phase: rng.next() * Math.PI * 2,
    pulseRate: 2.2 * vary(.34),
    sweep: profile.sweep * vary(.055),
    idlePace: profile.idle * vary(.12),
    // Neutral feather values never change hue or erase species marks.
    colorValue: rng.int(plan.biologicalVariant === 'winter' ? 247 : 238, 255),
    minimumCueMs: rng.int(156, 224),
  };
}

export function birdTone(colorValue: number) {
  return colorValue * 0x010101;
}
