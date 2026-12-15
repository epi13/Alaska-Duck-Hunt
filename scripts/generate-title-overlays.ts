import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { birdSpriteBySpecies, frameFor } from '../src/data/bird-sprites';

type Rect = { x: number; y: number; w: number; h: number };
type PixelImage = { data: Buffer; w: number; h: number };
type Point = readonly [number, number];
type Atlas = { frames: Record<string, { frame: Rect; artOffset?: { x: number; y: number } }>; meta: { size: { w: number; h: number } } };

const bytesPerPixel = 4;
const titleFrame = 152;

function readRgba(file: string, { w, h }: Pick<Rect, 'w' | 'h'>): PixelImage {
  const data = execFileSync('magick', [file, '-depth', '8', 'rgba:-'], {
    maxBuffer: w * h * bytesPerPixel + 1024,
  });
  if (data.length !== w * h * bytesPerPixel) throw new Error('Unexpected dimensions for ' + file);
  return { data, w, h };
}

function saveRgba(output: string, { data, w, h }: PixelImage) {
  execFileSync(
    'magick',
    [
      '-size',
      w + 'x' + h,
      '-depth',
      '8',
      'rgba:-',
      '-strip',
      '-define',
      'png:exclude-chunks=date,time',
      'PNG32:' + output,
    ],
    { input: data },
  );
}

async function readAtlas(stem: string) {
  const atlas = JSON.parse(await readFile(stem + '/atlas.json', 'utf8')) as Atlas;
  const image = readRgba(stem + '/atlas.png', atlas.meta.size);
  return { image, frames: atlas.frames };
}

const blank = (w: number, h: number): PixelImage => ({
  w,
  h,
  data: Buffer.alloc(w * h * bytesPerPixel),
});

function copyPixel(
  source: PixelImage,
  target: PixelImage,
  sx: number,
  sy: number,
  dx: number,
  dy: number,
) {
  const offset = (sy * source.w + sx) * bytesPerPixel;
  source.data.copy(
    target.data,
    (dy * target.w + dx) * bytesPerPixel,
    offset,
    offset + bytesPerPixel,
  );
}

/**
 * Find the silhouette with the most pixels inside the nominal atlas cell.
 * An authored feather may extend outside the nominal cell. Searching a halo
 * recovers those pixels without bringing in a detached wing from another row.
 */
function isolateTitleBird(image: PixelImage, frame: Rect, label: string): Point[] {
  const halo = 20;
  const l = Math.max(0, frame.x - halo);
  const t = Math.max(0, frame.y - halo);
  const r = Math.min(image.w, frame.x + frame.w + halo);
  const b = Math.min(image.h, frame.y + frame.h + halo);
  const visited = new Set<number>();
  let best: Point[] = [];
  let bestOverlap = 0;
  function enqueue(queue: Point[], x: number, y: number) {
    if (x < l || x >= r || y < t || y >= b) return;
    const k = y * image.w + x;
    if (visited.has(k) || !image.data[k * bytesPerPixel + 3]) return;
    visited.add(k);
    queue.push([x, y]);
  }
  for (let y = t; y < b; y++) {
    for (let x = l; x < r; x++) {
      const queue: Point[] = [];
      enqueue(queue, x, y);
      let overlap = 0;
      for (let i = 0; i < queue.length; i++) {
        const [u, v] = queue[i]!;
        if (u >= frame.x && u < frame.x + frame.w && v >= frame.y && v < frame.y + frame.h)
          overlap++;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) if (dx || dy) enqueue(queue, u + dx, v + dy);
      }
      if (overlap > bestOverlap) {
        best = queue;
        bestOverlap = overlap;
      }
    }
  }
  if (!best.length || best.some(([x, y]) => x === l || y === t || x + 1 === r || y + 1 === b))
    throw new Error('Could not safely isolate title bird: ' + label);
  return best;
}

// Hand-traced stalks on the Copper River art, in source pixels. Only the reed
// silhouette is foreground; the path between the stalks remains behind the dog.
const reedStalks: readonly (readonly Point[])[] = [
  [
    [919, 589],
    [922, 589],
    [922, 597],
    [924, 603],
    [925, 610],
    [927, 615],
    [930, 622],
    [931, 632],
    [933, 638],
    [934, 647],
    [934, 651],
    [927, 651],
    [925, 644],
    [925, 634],
    [924, 628],
    [925, 623],
    [922, 619],
    [922, 615],
    [920, 608],
    [920, 601],
    [918, 596],
  ],
  [
    [941, 613],
    [944, 613],
    [943, 617],
    [941, 619],
    [940, 624],
    [938, 626],
    [936, 638],
    [933, 644],
    [933, 651],
    [929, 651],
    [930, 641],
    [934, 631],
    [936, 625],
    [937, 618],
  ],
  [
    [951, 613],
    [953, 613],
    [952, 620],
    [949, 623],
    [947, 627],
    [945, 635],
    [942, 643],
    [940, 651],
    [936, 651],
    [937, 646],
    [941, 636],
    [943, 628],
    [945, 623],
    [949, 619],
  ],
  [
    [907, 624],
    [909, 624],
    [913, 628],
    [915, 633],
    [917, 634],
    [920, 642],
    [924, 647],
    [924, 651],
    [920, 651],
    [915, 643],
    [913, 639],
    [911, 634],
    [910, 631],
    [907, 629],
  ],
];

function contains(poly: readonly Point[], x: number, y: number) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export async function generateTitleOverlays(outputDir: string, backgroundPath: string) {
  for (const [id, variant] of [
    ['mallard', 'drake'],
    ['pintail', 'hen'],
    ['teal', 'drake'],
  ] as const) {
    const { image, frames } = await readAtlas('public/assets/birds/' + id);
    const bird = birdSpriteBySpecies.get(id)!;
    const cycle = bird.animations.flying.frames;
    if (cycle.length !== 4) throw new Error('Expected four title flight poses for ' + id);
    const strip = blank(titleFrame * cycle.length, titleFrame);
    cycle.forEach((pose, index) => {
      const { frame: cell, artOffset } = frames[frameFor(bird, variant, 'natural', pose)]!;
      for (const [x, y] of isolateTitleBird(image, cell, id + '/' + pose)) {
        const dx = x - cell.x - (artOffset?.x ?? 0) + (titleFrame - cell.w) / 2;
        const dy = y - cell.y - (artOffset?.y ?? 0) + (titleFrame - cell.h) / 2;
        if (dx < 2 || dx >= titleFrame - 2 || dy < 2 || dy >= titleFrame - 2)
          throw new Error('Title pose too large for its isolated frame: ' + id + '/' + pose);
        copyPixel(image, strip, x, y, dx + index * titleFrame, dy);
      }
    });
    saveRgba(outputDir + '/title-flight-' + id + '.png', strip);
  }

  const dog = await readAtlas('public/assets/characters/alaska-husky');
  const idle = blank(256, 128);
  // Both poses keep the paws anchored. The old preview also included a bound.
  ['idle/0', 'alert/0'].forEach((pose, index) => {
    const cell = dog.frames[pose]!.frame;
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 128; x++)
        copyPixel(dog.image, idle, cell.x + x, cell.y + y, index * 128 + x, y);
  });
  saveRgba(outputDir + '/title-husky-idle.png', idle);

  const background = readRgba(backgroundPath, { w: 1280, h: 720 });
  const reeds = blank(88, 62);
  for (let y = 0; y < reeds.h; y++) {
    for (let x = 0; x < reeds.w; x++) {
      const sx = 879 + x;
      const sy = 589 + y;
      if (reedStalks.some((poly) => contains(poly, sx + 0.5, sy + 0.5)))
        copyPixel(background, reeds, sx, sy, x, y);
    }
  }
  saveRgba(outputDir + '/start-foreground-reeds.png', reeds);
}
