import { execFileSync } from 'node:child_process';

// Tail extents traced in each original 128px winter pose. Keep the dark tail,
// eye and bill rather than globally bleaching the bird or changing its outline.
const tails = [
  [100, 89, 117, 100],
  [93, 85, 109, 101],
  [81, 82, 101, 95],
  [91, 71, 113, 85],
  [91, 82, 106, 95],
  [93, 64, 112, 75],
  [80, 63, 98, 74],
  [8, 73, 26, 84],
  [93, 68, 114, 81],
  [94, 58, 114, 70],
  [93, 51, 112, 62],
  [94, 58, 112, 68],
  [77, 29, 95, 49],
  [87, 58, 103, 72],
  [81, 60, 97, 74],
  [82, 48, 100, 63],
] as const;

const canvasWidth = 2048;
const canvasHeight = 512;
const cellSize = 128;
const limit = (value: number) => Math.min(1, Math.max(0, value));

function ocularAccent(data: Buffer, x: number, y: number) {
  const points = [];
  for (let dy = 0; dy < cellSize; dy++) {
    for (let dx = 0; dx < cellSize; dx++) {
      const k = ((y + dy) * canvasWidth + x + dx) * 4;
      const [r, g, b, a] = [data[k]!, data[k + 1]!, data[k + 2]!, data[k + 3]!];
      if (a > 120 && r > 145 && r > 2.1 * Math.max(g, b)) points.push([dx, dy] as const);
    }
  }
  if (points.length < 4) throw new Error('Willow pose is missing its authored eye reference.');
  return [
    points.reduce((sum, [x]) => sum + x, 0) / points.length,
    points.reduce((sum, [, y]) => sum + y, 0) / points.length,
  ] as const;
}

export function tintWillowWinterAtlas(path: string) {
  const data = execFileSync('magick', [path, '-depth', '8', 'rgba:-'], {
    maxBuffer: 5 * 1024 * 1024,
  });
  if (data.length !== canvasWidth * canvasHeight * 4)
    throw new Error('Unexpected Willow Ptarmigan atlas dimensions.');

  // The second half of the atlas contains the two winter individual treatments.
  for (const variant of [1024, 1536]) {
    for (const [index, tail] of tails.entries()) {
      const x = variant + (index % 4) * cellSize;
      const y = Math.floor(index / 4) * cellSize;
      const [eyeX, combY] = ocularAccent(data, x, y);
      const billX = eyeX + (index === 7 ? 7 : -7);
      for (let dy = 0; dy < cellSize; dy++) {
        for (let dx = 0; dx < cellSize; dx++) {
          const k = ((y + dy) * canvasWidth + x + dx) * 4;
          const [r, g, b, alpha] = [data[k]!, data[k + 1]!, data[k + 2]!, data[k + 3]!];
          if (!alpha) continue;
          if (dx >= tail[0] && dx <= tail[2] && dy >= tail[1] && dy <= tail[3]) continue;
          if (((dx - billX) / 4.4) ** 2 + ((dy - combY - 4.5) / 2.5) ** 2 < 1) continue;
          const eye = ((dx - eyeX) / 2.5) ** 2 + ((dy - combY - 3.0) / 1.8) ** 2 < 1;
          if (eye) continue;
          const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          const red = r > 110 && r > Math.max(g, b) * 1.65;
          const nearFace = Math.abs(dx - eyeX) < 3.6 && Math.abs(dy - combY) < 1.8;
          const strength = red && nearFace ? 0.48 : limit((205 - light) / 85);
          const pale = 201 + 0.16 * light;
          for (const [i, color] of [r, g, b].entries()) {
            data[k + i] = Math.round(color + (pale + i * 2 - color) * strength);
          }
        }
      }
    }
  }

  execFileSync(
    'magick',
    [
      '-size',
      canvasWidth + 'x' + canvasHeight,
      '-depth',
      '8',
      'rgba:-',
      '-strip',
      '-define',
      'png:exclude-chunks=date,time',
      'PNG32:' + path,
    ],
    { input: data },
  );
}
