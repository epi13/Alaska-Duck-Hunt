import { it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { BIRD_STATES } from './birds/bird-state';
import { birdPlacementCompatibility } from './birds/bird-placement';
import {
  CAMPAIGN_LOCATION_IDS,
  recoverCampaignProgress,
  campaignCurrentLocation,
} from './campaign/campaign-progression';
// Frozen from the pre-port logic at 7a0b0d6. Include rejection reasons and persisted order.
it('preserves all 6624 combinations of placement rules', () => {
  const placements = createHash('sha256');
  for (const state of BIRD_STATES)
    for (const species of ['crane', 'mallard'])
      for (const family of ['dabbler', 'diver', 'seaDuck', 'goose', 'crane', 'upland'] as const)
        for (const surface of [
          'openWater',
          'shallowWater',
          'mudflat',
          'shoreline',
          'marshGrass',
          'tallGrass',
          'tundraGround',
          'snowGround',
          'forestFloor',
          'lowBranch',
          'rockyCoast',
          'riverEdge',
        ] as const)
          for (const allow of [false, true]) {
            placements.update(
              JSON.stringify(birdPlacementCompatibility(species, family, state, surface, allow)),
            );
          }
  expect(placements.digest('hex')).toBe(
    '6a07c1c429f0a46e5189d64de10674def99e7fcc85e547eedf735527560e899c',
  );
});

it('recovers all 4096 campaign completion patterns with three unlock policies', () => {
  const saves = createHash('sha256');
  const list = (bits: number) => CAMPAIGN_LOCATION_IDS.filter((_, i) => bits & (1 << i));
  for (let bits = 0; bits < 4096; bits++)
    for (const extra of [0, 4095, (bits * 137) & 4095]) {
      const progress = recoverCampaignProgress({
        completedLocations: list(bits),
        unlockedLocations: list(extra),
      });
      saves.update(JSON.stringify([progress, campaignCurrentLocation(progress)]));
    }
  expect(saves.digest('hex')).toBe(
    'e1e3e937faa12b2f9318f5a0f1d482b8b6068e21d5e21706629809527f1f43e0',
  );
});
