import { birdBehaviors } from '../data/bird-behaviors';
import { createRoundConfig } from '../data/mode-configs';
import { createBirdPlan, createFlockPlans } from './birds/bird-plan';
import { SeededRandom } from './rng';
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

it('preserves 2,048 seeded flocks and the subsequent draw across all formation and variant policies', () => {
  const digest = createHash('sha256');
  const policies = ['independent', 'mixed-required', 'flock-consistent'] as const;
  const formations = ['single', 'wave', 'line', 'vee', 'pair', 'cluster'] as const;
  for (const bird of birdBehaviors)
    for (let i = 0; i < 128; i++) {
      const rng = new SeededRandom(i);
      const plans = createFlockPlans(
        {
          ...bird,
          biologicalVariantPolicy: policies[i % policies.length]!,
          formation: [formations[i % formations.length]!],
          flockSize: [8, 8],
        },
        rng,
        i % 9,
      );
      digest.update(JSON.stringify([plans, rng.next()]));
    }
  expect(digest.digest('hex')).toBe(
    '546590deb61451ad96b8a7e7468724b7af3da31698c6456487f967d431ebf8ee',
  );
});

it('reproduces 1,080 original configurations across all nine modes', () => {
  const digest = createHash('sha256');
  const weather = ['clear', 'rain', 'snow', 'fog', 'wind'] as const;
  for (const mode of [
    'campaign',
    'classic',
    'endless',
    'species',
    'identification',
    'time',
    'practice',
    'daily',
    'custom',
  ] as const)
    for (let i = 0; i < 120; i++) {
      const options =
        i % 10 === 0
          ? {}
          : {
              roundIndex: i % 12,
              difficulty: (i % 5) + 1,
              magazineSize: 1 + (i % 20),
              flockCap: (i % 30) + 1,
              durationSeconds: 30 + i,
              weather: weather[i % 5]!,
            };
      digest.update(
        JSON.stringify(createRoundConfig(mode, options, new Date(Date.UTC(2026, 0, i + 1)))),
      );
    }
  expect(digest.digest('hex')).toBe(
    '0e79fbd936875cadaa36016824b7a366b5266cac8b57c8a724f264aa92400ec9',
  );
});

it('preserves weighted choices and the following draw across MNCS view boundaries', () => {
  const digest = createHash('sha256');
  for (const size of [1, 2, 17, 255, 256, 257, 512, 1000]) {
    const items = Array.from({ length: size }, (_, i) => ({
      value: i,
      weight: i % 5 === 1 ? -1 : ((i % 11) + 1) / 13,
    }));
    for (let seed = 0; seed < 256; seed++) {
      const rng = new SeededRandom(seed);
      digest.update(JSON.stringify([rng.weighted(items), rng.next()]));
    }
  }
  expect(digest.digest('hex')).toBe(
    '16f32664d79266aa5ab367cda2cdcfa74e58497bc9262df5b51e37a249faa768',
  );
});

it('rejects empty or nonpositive weighted choices without spending a draw', () => {
  const rng = new SeededRandom(42);
  expect(() => rng.weighted([])).toThrow(RangeError);
  expect(() =>
    rng.weighted([
      { value: 5, weight: -1 },
      { value: 6, weight: 0 },
    ]),
  ).toThrow(RangeError);
  expect(rng.next()).toBe(new SeededRandom(42).next());
});

it('samples the original integer ranges without wrapping the inclusive flock width', () => {
  for (const [low, high, expected] of [
    [0, 2147483647, 1401532956],
    [4294967296, 4294967297, 4294967297],
    [0, Number.MAX_SAFE_INTEGER, 5878455283482624],
  ] as const) {
    const profile = { ...birdBehaviors[0]!, flockSize: [low, high] as const };
    expect(createBirdPlan(profile, new SeededRandom(45)).flockSize).toBe(expected);
  }
});
