import type { BirdState } from '../core/birds/bird-state';
import type { AuthoredFacing } from '../core/birds/bird-facing';
import type { BirdFamily } from './bird-behaviors';

// Pose names are part of the on-disk atlas format. They do NOT have the
// same meaning at every cell across the five source layouts.
export const atlasPoses = {
  dabbler: ['concealed', 'resting', 'foraging', 'alert', 'preTakeoff', 'walking', 'takeoff', 'landing', 'climbing', 'flying-up', 'flying', 'flying-down', 'banking', 'descending', 'hit', 'falling'],
  diver: ['resting', 'swimming', 'preDive', 'diving', 'surfacing', 'alert', 'preTakeoff', 'takeoff', 'climbing', 'flying-up', 'flying', 'flying-down', 'banking', 'landing', 'hit', 'falling'],
  goose: ['resting', 'foraging', 'sentry', 'alert', 'walking', 'alert-call', 'preTakeoff', 'run', 'takeoff', 'flying-up', 'flying', 'flying-down', 'banking', 'landing', 'hit', 'falling'],
  upland: ['concealed', 'resting', 'walking', 'foraging', 'alert', 'preTakeoff', 'hop', 'takeoff', 'flying-up', 'flying', 'flying-down', 'glide', 'descending', 'landing', 'hit', 'falling'],
  crane: ['concealed', 'foraging', 'revealing', 'standingBonus', 'standing', 'alert', 'preTakeoff', 'run', 'takeoff', 'flying-up', 'flying', 'flying-down', 'landing', 'display', 'hit', 'falling'],
} as const;

export type BirdClip = Exclude<BirdState, 'escaped'> | 'glide';
export interface BirdAnimationDefinition {
  frames: readonly string[];
  frameRate: number;
  repeat: number;
}

const loop = (frames: readonly string[], frameRate = 2, repeat = -1): BirdAnimationDefinition => ({
  frames, frameRate, repeat,
});
const once = (...frames: string[]) => loop(frames, 6, 0);

export function atlasLayout(family: BirdFamily) {
  return family === 'seaDuck' ? 'diver' : family;
}

// All clean cruise cells are in the third row. In particular, the first
// dabbler cell is an upstroke despite its historical "climbing" name.
export function wingCycle(family: BirdFamily): readonly number[] {
  switch (atlasLayout(family)) {
    case 'dabbler': return [0, 3, 2, 1];
    case 'upland':
    case 'crane': return [0, 1, 2, 3];
    default: return [1, 2, 3, 2];
  }
}

export function birdClips(family: BirdFamily, species: string, cadence: number): Record<BirdClip, BirdAnimationDefinition> {
  const layout = atlasLayout(family);
  const cycle = wingCycle(family).map((column) => atlasPoses[layout][8 + column]!);
  const [up, level, down] = cycle as [string, string, string, string];
  const rest = layout === 'crane' ? 'standing' : 'resting';
  const feed = layout === 'diver' ? 'swimming'
    : layout === 'dabbler' && ['mallard', 'teal'].includes(species) ? 'preTakeoff' : 'foraging';
  const walk = layout === 'goose' || layout === 'upland' ? 'walking' : rest;
  const crouch = layout === 'crane' || layout === 'goose' ? ['preTakeoff', 'run'] : ['preTakeoff'];
  const bank = layout === 'crane' || layout === 'upland' ? level : 'banking';
  const glide = layout === 'upland' ? 'glide' : layout === 'crane' ? 'flying-down' : level;
  const cruise = loop(cycle, cadence);

  return {
    concealed: loop([layout === 'crane' || layout === 'upland' || layout === 'dabbler' ? 'concealed' : rest]),
    resting: loop([rest, rest, rest, 'alert'], 1.25),
    foraging: loop([feed, feed, rest, feed, 'alert'], 1.8),
    walking: loop([walk, walk, feed, walk, 'alert'], 2.5),
    swimming: loop([rest, rest, layout === 'diver' ? 'swimming' : 'alert', rest], 1.5),
    diving: layout === 'diver'
      ? loop(['swimming', 'preDive', 'diving', 'surfacing', rest, rest], 3)
      : loop([rest, feed]),
    perched: loop([rest, rest, 'alert'], 1.2),
    alert: layout === 'goose' ? once('sentry', 'alert-call', 'alert') : once('alert'),
    revealing: layout === 'crane' ? loop(['revealing', 'standingBonus'], 1, 0) : once('alert'),
    standingBonus: layout === 'crane' ? loop(['standingBonus', 'standing'], 1.5) : loop(['alert']),
    preTakeoff: once(...crouch),
    takeoff: once('takeoff', up, level, down),
    flying: cruise,
    distant: cruise,
    banking: loop([bank, level, down, level], cadence),
    climbing: cruise,
    descending: loop([glide, glide, up, level, down, level], cadence),
    landing: once('landing', 'landing', rest),
    settled: loop([rest, 'alert', rest, rest], 1.5),
    returning: cruise,
    glide: loop([glide], 1),
    hit: once('hit'),
    falling: once('falling'),
  };
}

/** Direction of the actual drawing, before horizontal mirroring. */
export function poseFacing(
  species: string,
  variant: string,
  pose: string,
  fallback: AuthoredFacing,
): AuthoredFacing {
  if (species === 'ptarmigan') {
    if (variant === 'winter') return pose === 'takeoff' ? 'right' : 'left';
    if (['concealed', 'resting', 'alert', 'preTakeoff'].includes(pose)) return 'left';
  }
  if (species === 'canada-goose' && pose === 'run') return 'right';
  if (species === 'spectacled' && pose === 'resting') return 'left';
  if (species === 'harlequin' && (pose === 'preDive' || pose === 'diving')) return 'right';
  return fallback;
}
