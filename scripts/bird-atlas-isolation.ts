import { execFileSync } from 'node:child_process';

export const FRAME_GUTTER = 2;
const CHANNELS = 4;
const GRID = 4;
const CORE_ALPHA = 32;

export type ArtOffset = { readonly x: number; readonly y: number };
type Cutout = {
  readonly pixels: readonly number[];
  readonly coverage: Uint32Array;
  readonly bounds: readonly [number, number, number, number];
};

function transparentComponents(
  pixels: Uint8Array,
  width: number,
  size: number,
  start: number,
): Cutout[] {
  const tile = size / GRID;
  const seen = new Uint8Array(size * size);
  const components: Cutout[] = [];
  const alpha = (x: number, y: number) => pixels[(y * width + start + x) * CHANNELS + 3]!;

  for (let seed = 0; seed < seen.length; seed++) {
    if (seen[seed] || !alpha(seed % size, Math.floor(seed / size))) continue;
    seen[seed] = 1;
    const points = [seed];
    const coverage = new Uint32Array(GRID * GRID);
    let xl = size;
    let yl = size;
    let xr = 0;
    let yr = 0;

    for (let at = 0; at < points.length; at++) {
      const y = Math.floor(points[at]! / size);
      const x = points[at]! % size;
      xl = Math.min(xl, x);
      yl = Math.min(yl, y);
      xr = Math.max(xr, x);
      yr = Math.max(yr, y);
      if (alpha(x, y) >= CORE_ALPHA)
        coverage[Math.floor(y / tile) * GRID + Math.floor(x / tile)]! += 1;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(size - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(size - 1, x + 1); nx++) {
          const next = ny * size + nx;
          if (seen[next] || !alpha(nx, ny)) continue;
          seen[next] = 1;
          points.push(next);
        }
      }
    }
    components.push({ pixels: points, coverage, bounds: [xl, yl, xr, yr] });
  }
  return components;
}

function safeShift(low: number, high: number, frameSize: number, label: string) {
  const min = FRAME_GUTTER - low;
  const max = frameSize - 1 - FRAME_GUTTER - high;
  if (min > max) throw new Error(label + ' does not fit without clipping its silhouette');
  return Math.max(min, Math.min(0, max));
}

/**
 * Claim each pose's dominant connected silhouette by its footprint, then recover
 * the full component across nominal source lines. Do not crop a neighboring wing
 * as a "frame," discard a true tip, repeat an actor, or resize the released atlas.
 */
export function isolateBirdAtlasPixels(
  pixels: Uint8Array,
  width: number,
  height: number,
  label: string,
) {
  if (height <= 0 || height % GRID || width % height || pixels.length !== width * height * CHANNELS)
    throw new Error('Invalid raw atlas dimensions for ' + label);
  const frameSize = height / GRID;
  const normalized = new Uint8Array(pixels.length);
  const offsets: ArtOffset[][] = [];

  for (let strip = 0; strip < width / height; strip++) {
    const start = strip * height;
    const components = transparentComponents(pixels, width, height, start);
    const owners = new Set<Cutout>();
    const transforms: ArtOffset[] = [];

    for (let cell = 0; cell < GRID * GRID; cell++) {
      const key = label + ' strip ' + strip + ', cell ' + cell;
      const component = components.reduce<Cutout | undefined>(
        (leader, candidate) =>
          candidate.coverage[cell]! > (leader?.coverage[cell] ?? 0) ? candidate : leader,
        undefined,
      );
      if (!component || owners.has(component))
        throw new Error(key + ' has no unique connected silhouette');
      owners.add(component);
      const total = component.coverage.reduce((count, n) => count + n, 0);
      if (component.coverage[cell]! < total * 0.66)
        throw new Error(key + ' is ambiguous; review the authored sheet instead of guessing');
      const [xl, yl, xr, yr] = component.bounds;
      const x0 = (cell % GRID) * frameSize;
      const y0 = Math.floor(cell / GRID) * frameSize;
      const x = safeShift(xl - x0, xr - x0, frameSize, key);
      const y = safeShift(yl - y0, yr - y0, frameSize, key);
      transforms.push({ x, y });

      for (const point of component.pixels) {
        const sx = (point % height) + start;
        const sy = Math.floor(point / height);
        const source = (sy * width + sx) * CHANNELS;
        const dest = ((sy + y) * width + sx + x) * CHANNELS;
        for (let channel = 0; channel < CHANNELS; channel++)
          normalized[dest + channel] = pixels[source + channel]!;
      }
    }
    offsets.push(transforms);
  }
  return { pixels: normalized, offsets };
}

export function isolateBirdAtlas(file: string, height: number, label: string) {
  const width = 4 * height;
  const input = execFileSync('magick', [file, '-depth', '8', 'rgba:-'], {
    maxBuffer: width * height * CHANNELS + 1024,
  });
  const { pixels, offsets } = isolateBirdAtlasPixels(input, width, height, label);
  execFileSync(
    'magick',
    [
      '-size',
      width + 'x' + height,
      '-depth',
      '8',
      'rgba:-',
      '-strip',
      '-define',
      'png:exclude-chunks=date,time',
      'PNG32:' + file,
    ],
    { input: pixels },
  );
  return offsets;
}
