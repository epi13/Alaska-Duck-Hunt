import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FRAME_GUTTER, isolateBirdAtlasPixels } from '../../scripts/bird-atlas-isolation';
import { auditFrameAlpha, pngAlpha } from '../../scripts/png-frame-audit';
import { compensatedBirdOrigin } from '../core/birds/bird-facing';
import { birdSprites } from './bird-sprites';

describe('bird atlas isolation', () => {
  it.each(birdSprites)(
    'audits all 64 named $speciesId frames and the shipped preview',
    (sprite) => {
      const path = 'public/' + sprite.imagePath;
      const texture = pngAlpha(readFileSync(path));
      const atlas = JSON.parse(readFileSync('public/' + sprite.atlasPath, 'utf8')) as {
        frames: Record<
          string,
          {
            frame: { x: number; y: number; w: number; h: number };
            artOffset: { x: number; y: number };
          }
        >;
        meta: { transparentFrameGutter: number };
      };
      expect(Object.keys(atlas.frames)).toHaveLength(64);
      expect(atlas.meta.transparentFrameGutter).toBe(FRAME_GUTTER);
      expect(texture.width).toBe(sprite.frameSize * 16);
      expect(texture.height).toBe(sprite.frameSize * 4);
      for (const [name, { frame, artOffset }] of Object.entries(atlas.frames)) {
        const result = auditFrameAlpha(texture, frame, FRAME_GUTTER);
        expect(result.active, name).toBeGreaterThan(150);
        expect(result.contaminated, name).toBe(0);
        expect(result.disconnected, name).toBe(0);
        expect(Math.max(Math.abs(artOffset.x), Math.abs(artOffset.y))).toBeLessThan(
          sprite.frameSize / 3,
        );
      }
      const preview = pngAlpha(readFileSync('public/' + sprite.previewPath));
      for (let index = 0; index < 4; index++) {
        const { contaminated, disconnected, active } = auditFrameAlpha(
          preview,
          {
            x: index * sprite.frameSize,
            y: 0,
            w: sprite.frameSize,
            h: sprite.frameSize,
          },
          FRAME_GUTTER,
        );
        expect(active).toBeGreaterThan(150);
        expect(contaminated).toBe(0);
        expect(disconnected).toBe(0);
      }
    },
  );

  it('recovers a true wing above its source row, excludes it from the neighboring pose, and drops an unrelated fleck', () => {
    const size = 64;
    const pixels = new Uint8Array(size * size * 4);
    function paint(x: number, y: number, kind = 100) {
      pixels.set([kind, 100, 100, 255], (y * size + x) * 4);
    }
    for (let cell = 0; cell < 16; cell++)
      for (let x = 5; x < 10; x++)
        for (let y = 5; y < 9; y++) paint((cell % 4) * 16 + x, Math.floor(cell / 4) * 16 + y);
    for (let y = 14; y <= 21; y++) paint(5, y, 77);
    paint(12, 11, 33);
    const normalized = isolateBirdAtlasPixels(pixels, size, size, 'fixture');
    const pointsWithColor = (color: number) =>
      normalized.pixels.filter((channel, i) => i % 4 === 0 && channel === color).length;
    expect(normalized.offsets[0]![4]).toEqual({ x: 0, y: 4 });
    expect(normalized.offsets[0]![0]).toEqual({ x: 0, y: 0 });
    expect(pointsWithColor(77)).toBe(8);
    expect(pointsWithColor(33)).toBe(0);
    expect(normalized.pixels[(18 * size + 5) * 4]).toBe(77);
  });

  it('preserves the authored position of every offset pixel regardless of sprite mirroring', () => {
    const anchor = [0.5, 0.79] as const;
    const offset = { x: -7, y: 27 };
    const width = 128;
    const originalPixel = [39, 82];
    const placedPixel = [originalPixel[0]! + offset.x, originalPixel[1]! + offset.y];
    for (const flipped of [false, true]) {
      const [x, y] = compensatedBirdOrigin(anchor, offset, width, flipped);
      const mirror = (value: number) => (flipped ? width - value : value);
      expect(mirror(placedPixel[0]!) - x * width).toBeCloseTo(
        mirror(originalPixel[0]!) - anchor[0] * width,
      );
      expect(placedPixel[1]! - y * width).toBeCloseTo(originalPixel[1]! - anchor[1] * width);
    }
  });
});
