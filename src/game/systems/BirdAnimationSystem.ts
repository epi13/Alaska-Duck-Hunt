import type Phaser from 'phaser';
import type { IndividualVisualVariant } from '../../core/birds/bird-plan';
import type { BirdAnimationDefinition, BirdClip } from '../../data/bird-clips';
import { birdSprites, frameFor, type BirdSpriteDefinition } from '../../data/bird-sprites';

export function birdAnimationKey(
  definition: BirdSpriteDefinition,
  biologicalVariant: string,
  individualVisualVariant: IndividualVisualVariant,
  state: BirdClip,
) {
  return `${definition.textureKey}-${biologicalVariant}-${individualVisualVariant}-${state}`;
}

export function registerBirdAnimations(scene: Phaser.Scene) {
  for (const definition of birdSprites) {
    const texture = scene.textures.get(definition.textureKey);
    for (const biologicalVariant of definition.biologicalVariants) {
      for (const individualVisualVariant of definition.individualVisualVariants) {
        for (const [state, animation] of Object.entries(definition.animations) as [BirdClip, BirdAnimationDefinition][]) {
          const key = birdAnimationKey(definition, biologicalVariant, individualVisualVariant, state);
          if (scene.anims.exists(key)) continue;
          const frames = animation.frames.map((pose) => {
            const name = frameFor(definition, biologicalVariant, individualVisualVariant, pose);
            if (!texture.has(name)) throw new Error(`Missing frame ${definition.speciesId}/${state}: ${name}`);
            return name;
          });
          scene.anims.create({ key, frames: frames.map((frame) => ({ key: definition.textureKey, frame })), frameRate: animation.frameRate, repeat: animation.repeat });
        }
      }
    }
  }
}
