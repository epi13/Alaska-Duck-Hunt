import Phaser from 'phaser';
import { foliageRowShift } from '../../core/scenes/landscape-weather';
import { habitatFrame, type HabitatAtlas } from '../../data/scene-art';

const HALF = 5;
const COLUMNS = 4;

export interface FoliagePose {
  readonly key: string;
  readonly width: number;
  readonly height: number;
  readonly paddedWidth: number;
  readonly padding: number;
}

/** Bake a small shared pose strip for each plant used this round. Deformation
 * works in Canvas and WebGL and never needs a texture upload during play. */
export function bakeFoliage(scene: Phaser.Scene, atlas: HabitatAtlas, frame: number): FoliagePose {
  const key = `foliage-${atlas}-${frame}`;
  const { x, y, width, height } = habitatFrame(atlas, frame);
  const padding = Math.ceil(height * 0.163);
  const paddedWidth = width + 2 * padding;
  if (!scene.textures.exists(key)) {
    const src = scene.textures.get(`habitat-${atlas}`).getSourceImage() as HTMLImageElement;
    const canvas = scene.textures.createCanvas(key, COLUMNS * paddedWidth, height * 3)!;
    const ink = canvas.getContext();
    ink.imageSmoothingEnabled = false;
    for (let i = 0; i <= HALF * 2; i++) {
      const col = (i % COLUMNS) * paddedWidth;
      const row = Math.floor(i / COLUMNS) * height;
      const bend = (i - HALF) / HALF;
      for (let strip = 0; strip < height; strip += 2) {
        const h = Math.min(2, height - strip);
        const offset = foliageRowShift(strip, height, padding, bend);
        ink.drawImage(src, x, y + strip, width, h, col + padding + offset, row + strip, width, h);
      }
      canvas.add(`lean-${i}`, 0, col, row, paddedWidth, height);
    }
    canvas.refresh();
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.textures.remove(key));
  }
  return { key, width, height, paddedWidth, padding };
}

export function renderFoliage(
  sprite: Phaser.GameObjects.Sprite,
  deflection: number,
  neutralAngle = 0,
) {
  // Flip of the base artwork mustn't also flip the prevailing wind.
  const local = sprite.flipX ? -deflection : deflection;
  const frame = `lean-${HALF + Math.round(HALF * local)}`;
  if (sprite.frame.name !== frame) sprite.setFrame(frame);
  // Between baked bends, smoothly share a small amount of motion at the base
  // to avoid a wholly stepped animation. Rotation is about the planted root.
  sprite.setAngle(neutralAngle + 1.15 * deflection);
}

export const neutralFoliageFrame = `lean-${HALF}`;
