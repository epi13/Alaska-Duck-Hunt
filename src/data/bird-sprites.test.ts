import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { poseFacing, wingCycle } from './bird-clips';
import { frameFor } from './bird-sprites';
import { BIRD_STATES } from '../core/birds/bird-state';
import { birdPlacementCompatibility } from '../core/birds/bird-placement';
import { birdBehaviors } from './bird-behaviors';
import { birdSprites, birdSpriteBySpecies, contactAnchorFor } from './bird-sprites';
import { species } from './content';

describe('bird sprite atlas manifest', () => {
  it('maps every species to a bounded biological and individual-treatment atlas without fallbacks', () => {
    expect(birdSprites).toHaveLength(16);
    expect(new Set(birdSprites.map((sprite) => sprite.speciesId)).size).toBe(16);
    expect(new Set(birdSprites.map((sprite) => sprite.textureKey)).size).toBe(16);
    expect(new Set(species.map((entry) => entry.id))).toEqual(new Set(birdSprites.map((sprite) => sprite.speciesId)));
    for (const sprite of birdSprites) {
      expect(sprite.biologicalVariants).toHaveLength(2);
      expect(sprite.individualVisualVariants).toEqual(['natural', 'alternate']);
      expect(sprite.imagePath).toBe(`assets/birds/${sprite.speciesId}/atlas.png`);
      expect(sprite.atlasPath).toBe(`assets/birds/${sprite.speciesId}/atlas.json`);
      expect(sprite.previewPath).toBe(`assets/birds/${sprite.speciesId}/preview.png`);
      expect(sprite.animations.flying?.frames.length).toBeGreaterThanOrEqual(3);
      expect(sprite.targetableStates).toContain('flying');
      expect(birdSpriteBySpecies.get(sprite.speciesId)).toBe(sprite);
    }
  });

  it('resolves all clips on all 64 treatments and keeps preview and game wing cells identical', () => {
    for (const sprite of birdSprites) {
      const atlas = JSON.parse(readFileSync('public/' + sprite.atlasPath, 'utf8')) as {
        frames: Record<string, { frame: { x: number; y: number } }>;
      };
      expect(Object.keys(sprite.animations).sort()).toEqual([...BIRD_STATES.filter(s => s !== 'escaped'), 'glide'].sort());
      for (const [index, variant] of sprite.biologicalVariants.entries()) {
        for (const [treatment, visual] of sprite.individualVisualVariants.entries()) {
          for (const clip of Object.values(sprite.animations)) {
            expect(clip.frames.length).toBeGreaterThan(0);
            for (const pose of clip.frames) {
              const name = frameFor(sprite, variant, visual, pose);
              expect(atlas.frames[name], sprite.speciesId + '/' + name).toBeDefined();
            }
          }
          const cycle = sprite.animations.flying.frames;
          expect(new Set(cycle).size).toBeGreaterThanOrEqual(3);
          for (const [step, pose] of cycle.entries()) {
            const { frame } = atlas.frames[frameFor(sprite, variant, visual, pose)]!;
            expect(frame.y).toBe(2 * sprite.frameSize);
            expect(frame.x).toBe((index * 8 + treatment * 4 + wingCycle(sprite.family)[step]!) * sprite.frameSize);
          }
        }
      }
    }
  });

  it('uses the illustrated direction even when adjacent poses or seasonal sheets disagree', () => {
    expect(birdSpriteBySpecies.get('grouse')!.authoredFacing).toBe('left');
    expect(poseFacing('ptarmigan', 'summer', 'flying-up', 'right')).toBe('right');
    expect(poseFacing('ptarmigan', 'winter', 'flying-up', 'right')).toBe('left');
    expect(poseFacing('ptarmigan', 'winter', 'takeoff', 'right')).toBe('right');
    expect(poseFacing('canada-goose', 'adult', 'run', 'left')).toBe('right');
    expect(poseFacing('harlequin', 'hen', 'diving', 'left')).toBe('right');
    expect(poseFacing('spectacled', 'hen', 'resting', 'right')).toBe('left');
    for (const species of ['mallard', 'teal']) {
      for (const state of ['resting', 'foraging', 'settled'] as const) {
        expect(birdSpriteBySpecies.get(species)!.animations[state].frames).not.toContain('foraging');
      }
    }
  });

  it('authors every state-specific contact required by compatible spawn pairs', () => {
    for (const profile of birdBehaviors) {
      const sprite = birdSpriteBySpecies.get(profile.speciesId)!;
      for (const surface of profile.surfaces) for (const state of profile.initialStates) {
        const compatibility = birdPlacementCompatibility(profile.speciesId, profile.family, state, surface);
        if (!compatibility.compatible) continue;
        const anchor = contactAnchorFor(sprite, state, compatibility.contact);
        expect(anchor.x, `${profile.speciesId}/${state}/${compatibility.contact}`).toBeGreaterThanOrEqual(0);
        expect(anchor.x).toBeLessThanOrEqual(1);
        expect(anchor.y).toBeGreaterThanOrEqual(0);
        expect(anchor.y).toBeLessThanOrEqual(1);
      }
    }
  });
});
