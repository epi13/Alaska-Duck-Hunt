import { tags } from '../hunt.generated';
import { placement } from '../hunt';
import type { BirdSurface } from './bird-plan';
import { BIRD_STATES, type BirdState } from './bird-state';

export type BirdLocomotion = 'waterborne' | 'ground' | 'perch' | 'concealed' | 'airborne';
export type BirdFamily = 'dabbler' | 'diver' | 'seaDuck' | 'goose' | 'crane' | 'upland';
export type SpriteContactType =
  'feet' | 'belly' | 'waterline' | 'branchGrip' | 'concealedBaseline' | 'airborneCenter';

export interface BirdPlacementCompatibility {
  readonly compatible: boolean;
  readonly locomotion: BirdLocomotion;
  readonly contact: SpriteContactType;
  readonly requiresPerchId: boolean;
  readonly reason?: string;
}

const families: Record<BirdFamily, number> = {
  dabbler: 0,
  diver: 1,
  seaDuck: 2,
  goose: 3,
  crane: 4,
  upland: 5,
};
const surfaces: Record<BirdSurface, number> = {
  openWater: 0,
  shallowWater: 1,
  mudflat: 2,
  shoreline: 3,
  marshGrass: 4,
  tallGrass: 5,
  tundraGround: 6,
  snowGround: 7,
  forestFloor: 8,
  lowBranch: 9,
  rockyCoast: 10,
  riverEdge: 11,
};

function allowed(
  locomotion: BirdLocomotion,
  contact: SpriteContactType,
): BirdPlacementCompatibility {
  return { compatible: true, locomotion, contact, requiresPerchId: locomotion === 'perch' };
}

export function birdPlacementCompatibility(
  speciesId: string,
  family: BirdFamily,
  state: BirdState,
  surface: BirdSurface,
  allowAirborneStart = false,
): BirdPlacementCompatibility {
  const tag = placement(
    BIRD_STATES.indexOf(state),
    families[family],
    surfaces[surface],
    Number(speciesId === 'crane'),
    Number(allowAirborneStart),
  );
  switch (tag) {
    case tags.Placement.Air:
      return allowed('airborne', 'airborneCenter');
    case tags.Placement.BlockedAir:
      return incompatible(
        'airborne',
        'airborneCenter',
        'airborne starts require an explicit airborne wave',
      );
    case tags.Placement.Water:
      return allowed('waterborne', 'waterline');
    case tags.Placement.NeedsWater:
      return incompatible(
        'waterborne',
        'waterline',
        `${state} requires mapped open or shallow water`,
      );
    case tags.Placement.DryFamily:
      return incompatible(
        'waterborne',
        'waterline',
        `${family} does not support waterborne locomotion`,
      );
    case tags.Placement.Perch:
      return allowed('perch', 'branchGrip');
    case tags.Placement.NeedsPerch:
      return incompatible(
        'perch',
        'branchGrip',
        'perched birds require an upland family and mapped low branch',
      );
    case tags.Placement.BranchFamily:
      return incompatible('perch', 'branchGrip', `${family} cannot use a low-branch anchor`);
    case tags.Placement.Hidden:
      return allowed('concealed', 'concealedBaseline');
    case tags.Placement.Exposed:
      return incompatible(
        'concealed',
        'concealedBaseline',
        `${speciesId} cannot conceal on ${surface}`,
      );
    case tags.Placement.Feet:
      return allowed('ground', 'feet');
    case tags.Placement.Belly:
      return allowed('ground', 'belly');
    case tags.Placement.NeedsFeet:
    case tags.Placement.NeedsBelly:
      return incompatible(
        'ground',
        tag === tags.Placement.NeedsFeet ? 'feet' : 'belly',
        `${state} requires mapped dry or wet ground`,
      );
    case tags.Placement.DiverFeet:
    case tags.Placement.DiverBelly:
      return incompatible(
        'ground',
        tag === tags.Placement.DiverFeet ? 'feet' : 'belly',
        `${family} does not support ground locomotion`,
      );
    default:
      throw new Error('Unknown MNCS placement tag ' + tag);
  }
}

export function assertBirdPlacement(
  speciesId: string,
  family: BirdFamily,
  state: BirdState,
  surface: BirdSurface,
  perchId?: string,
  allowAirborneStart = false,
): BirdPlacementCompatibility {
  const result = birdPlacementCompatibility(speciesId, family, state, surface, allowAirborneStart);
  if (!result.compatible)
    throw new Error(`Invalid bird placement ${speciesId}/${state}/${surface}: ${result.reason}`);
  if (result.requiresPerchId && !perchId)
    throw new Error(`Invalid bird placement ${speciesId}/${state}/${surface}: missing perch id`);
  return result;
}

function incompatible(
  locomotion: BirdLocomotion,
  contact: SpriteContactType,
  reason: string,
): BirdPlacementCompatibility {
  return { compatible: false, locomotion, contact, requiresPerchId: false, reason };
}
