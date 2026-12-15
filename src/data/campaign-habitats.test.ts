import { describe, expect, it } from 'vitest';
import { CAMPAIGN_LOCATION_IDS } from '../core/campaign/campaign-progression';
import {
  canReleaseCover,
  canSignalCover,
  coverPhase,
  encounterSize,
  FIRST_COVER_AT,
  isCoverOnScreen,
  isLookalikeWave,
  nextCoverAt,
} from '../core/campaign/cover-encounter';
import {
  createCoverTransform,
  normalizedToWorld,
  projectScenePointNear,
} from '../core/scenes/scene-map';
import { propContainsPoint, validateScenePropLayout } from '../core/scenes/scene-props';
import { birdBehaviors } from './bird-behaviors';
import { profilesForLocation } from './bird-habitats';
import { campaignHabitats, campaignPropId, campaignPropLayout } from './campaign-habitats';
import { habitatReference, habitatReferences } from './habitat-references';
import { createRoundConfig } from './mode-configs';
import { sceneMapByLocation } from './scene-maps';

describe('guided campaign habitat and wave rules', () => {
  it('keeps a regional field source for every stage and distinctive local wildlife roles', () => {
    expect(Object.keys(habitatReferences)).toEqual([...CAMPAIGN_LOCATION_IDS]);
    for (const location of CAMPAIGN_LOCATION_IDS) {
      const note = habitatReference(location)!;
      const reference = new URL(note.url);
      expect(reference.protocol).toBe('https:');
      expect(reference.hostname).toMatch(/\.(gov)$/);
      expect(note.observation.length).toBeGreaterThan(40);
    }
    expect(habitatReference('toString')).toBeUndefined();
    expect(campaignHabitats.copper.targets).not.toContain('canada-goose');
    expect(campaignHabitats.copper.lookalikes).toContain('canada-goose');
    expect(campaignHabitats.yk.targets).toContain('scaup');
    expect(campaignHabitats.arctic.targets).not.toContain('scaup');
    expect(campaignHabitats.arctic.lookalikes).toContain('scaup');
  });
  it('covers all twelve areas with different cover pockets and region-calibrated visual motion', () => {
    expect(Object.keys(campaignHabitats)).toEqual([...CAMPAIGN_LOCATION_IDS]);
    expect(
      new Set(Object.values(campaignHabitats).map(({ motion }) => JSON.stringify(motion))).size,
    ).toBe(12);
    expect(new Set(Object.values(campaignHabitats).map(({ weather }) => weather))).toEqual(
      new Set(['clear', 'rain', 'fog', 'wind', 'snow']),
    );
  });

  it.each(CAMPAIGN_LOCATION_IDS)(
    '%s has reachable seasonal cover on desktop, phone and ultrawide',
    (id) => {
      const habitat = campaignHabitats[id];
      const scene = sceneMapByLocation.get(id)!;
      const layout = campaignPropLayout(id)!;
      const config = createRoundConfig('campaign', { locationId: id, flockCap: 30 });
      expect(config.flockCap).toBe(4);
      expect(config.targetSpeciesIds).toEqual(habitat.targets);
      expect(config.weather).toBe(habitat.weather);
      expect(validateScenePropLayout(layout, scene).filter(({ valid }) => !valid)).toEqual([]);

      const profiles = profilesForLocation(id, birdBehaviors);
      const roles = config.spawnSpecies.map(({ speciesId }) => speciesId);
      for (const site of habitat.covers) {
        const region = scene.regions.find(({ id }) => id === site.regionId)!;
        const start = projectScenePointNear(
          scene,
          region.surface,
          site.point,
          { regionId: region.id },
          0.016,
        );
        expect(start?.regionId).toBe(site.regionId);
        const occupants = profiles.filter(
          (p) => roles.includes(p.speciesId) && p.surfaces.includes(region.surface),
        );
        expect(occupants.length).toBeGreaterThan(0);
        if (region.surface !== 'openWater') {
          const prop = layout.placements.find(
            ({ id: propId }) => propId === campaignPropId(id, site.id),
          )!;
          expect(propContainsPoint(prop, start!.point)).toBe(true);
        } else {
          expect(site.cue).toBe('water');
        }
      }

      for (const species of roles) {
        const validSurfaces =
          profiles.find(({ speciesId }) => speciesId === species)?.surfaces ?? [];
        expect(
          habitat.covers.some(({ regionId }) =>
            validSurfaces.includes(scene.regions.find(({ id }) => id === regionId)!.surface),
          ),
        ).toBe(true);
      }

      for (const size of [
        [1605, 758],
        [390, 844],
        [844, 390],
        [2560, 1080],
      ] as const) {
        const transform = createCoverTransform(scene.sourceSize, size, 0.94);
        const activeSites = habitat.covers.filter((site) => {
          const region = scene.regions.find(({ id }) => id === site.regionId)!;
          const hasTarget = profiles.some(
            (p) => habitat.targets.includes(p.speciesId) && p.surfaces.includes(region.surface),
          );
          return (
            hasTarget && isCoverOnScreen(normalizedToWorld(site.point, transform), size[0], size[1])
          );
        });
        expect(activeSites.length, id + ' at ' + size.join('×')).toBeGreaterThan(0);
      }
      for (const assigned of config.spawnSpecies) {
        if (assigned.speciesId === 'spectacled') expect(assigned.role).toBe('protected');
      }
    },
  );

  it('starts with a single bird, keeps groups small, and leaves more windows than the quota', () => {
    for (const id of CAMPAIGN_LOCATION_IDS) {
      const config = createRoundConfig('campaign', { locationId: id });
      let start = FIRST_COVER_AT;
      let wave = 0;
      let opportunities = 0;
      // Conservative planning bound: every wave has one bird and takes the longest approach.
      while (start + 4_340 < (config.durationSeconds ?? 0) * 1_000) {
        if (!isLookalikeWave(wave)) opportunities++;
        start = nextCoverAt(start, start + 4_340, config.spawnCadenceMs, 470);
        wave++;
      }
      expect(opportunities).toBeGreaterThanOrEqual(config.passRequirements.minHits + 3);
    }
    expect(encounterSize(0, true, 4)).toBe(1);
    expect(encounterSize(4, true, 4)).toBe(2);
    expect(encounterSize(4, true, 1)).toBe(1);
  });

  it('signals before flight and keeps scent searches separate from water activity', () => {
    expect(canSignalCover(689, 0, true, 'scent')).toBe(false);
    expect(canSignalCover(820, 0, true, 'scent')).toBe(true);
    expect(canSignalCover(2_300, 0, false, 'scent')).toBe(false);
    expect(canSignalCover(3_650, 0, false, 'scent')).toBe(true);
    expect(canSignalCover(1_519, 0, true, 'water')).toBe(false);
    expect(canSignalCover(1_520, 0, false, 'water')).toBe(true);
    expect(canReleaseCover(680, 0, 'scent')).toBe(false);
    expect(canReleaseCover(690, 0, 'scent')).toBe(true);
    expect(coverPhase(0, { startedAt: 0 })).toBe('searching');
    expect(coverPhase(1000, { startedAt: 0, signalledAt: 900 })).toBe('signalling');
    expect(
      coverPhase(1_630, { startedAt: 0, signalledAt: 900, releasedAt: 1_420, visibleAt: 1_590 }),
    ).toBe('flushing');
    expect(
      coverPhase(2_120, { startedAt: 0, signalledAt: 900, releasedAt: 1_420, visibleAt: 1_590 }),
    ).toBe('watching');
  });

  it('uses winter ptarmigan where appropriate and leaves regular game mode density alone', () => {
    expect(campaignHabitats.willow.targets).toEqual(['ptarmigan']);
    expect(campaignHabitats.alpine.targets).toEqual(['ptarmigan']);
    expect(
      campaignHabitats.willow.covers.every(({ regionId }) => regionId === 'willow-snowfield'),
    ).toBe(true);
    expect(createRoundConfig('classic').flockCap).toBe(12);
  });
});
