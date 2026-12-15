import { inflateSync } from 'node:zlib';

type Rect = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

/** Decode just the alpha bytes of an ordinary, non-interlaced RGBA8 PNG. */
export function pngAlpha(buffer: Buffer) {
  if (
    buffer.length < 33 ||
    buffer.subarray(1, 4).toString() !== 'PNG' ||
    buffer[24] !== 8 ||
    buffer[25] !== 6 ||
    buffer[28] !== 0
  )
    throw new Error('Expected a non-interlaced PNG32 texture');

  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  const chunks: Buffer[] = [];
  for (let cursor = 8; cursor + 12 <= buffer.length;) {
    const bytes = buffer.readUInt32BE(cursor);
    const next = cursor + bytes + 12;
    if (next > buffer.length) throw new Error('Truncated PNG chunk');
    if (buffer.toString('ascii', cursor + 4, cursor + 8) === 'IDAT')
      chunks.push(buffer.subarray(cursor + 8, next - 4));
    cursor = next;
  }

  const stride = width * 4 + 1;
  const scan = inflateSync(Buffer.concat(chunks), { maxOutputLength: height * stride });
  if (scan.length !== height * stride) throw new Error('Unexpected PNG scanline length');
  const alpha = new Uint8Array(width * height);

  for (let y = 0; y < height; y++) {
    const filter = scan[y * stride];
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const byte = scan[y * stride + x * 4 + 4]!;
      const left = x ? alpha[idx - 1]! : 0;
      const up = y ? alpha[idx - width]! : 0;
      const northwest = x && y ? alpha[idx - width - 1]! : 0;
      switch (filter) {
        case 0:
          alpha[idx] = byte;
          break;
        case 1:
          alpha[idx] = byte + left;
          break;
        case 2:
          alpha[idx] = byte + up;
          break;
        case 3:
          alpha[idx] = byte + Math.floor((left + up) / 2);
          break;
        case 4:
          alpha[idx] = byte + paeth(left, up, northwest);
          break;
        default:
          throw new Error('Invalid PNG filter');
      }
    }
  }
  return { alpha, width, height };
}

function paeth(left: number, up: number, northwest: number) {
  const location = left + up - northwest;
  const dl = Math.abs(location - left);
  const du = Math.abs(location - up);
  const dn = Math.abs(location - northwest);
  return dl <= du && dl <= dn ? left : du <= dn ? up : northwest;
}

export function auditFrameAlpha(texture: ReturnType<typeof pngAlpha>, frame: Rect, gutter: number) {
  const { alpha, width } = texture;
  if (frame.x < 0 || frame.y < 0 || frame.x + frame.w > width || frame.y + frame.h > texture.height)
    throw new Error('Out-of-bounds sprite frame');

  const mask = new Uint8Array(frame.w * frame.h);
  let active = 0;
  let contaminated = 0;
  let seed = -1;
  for (let y = 0; y < frame.h; y++) {
    for (let x = 0; x < frame.w; x++) {
      if (!alpha[(frame.y + y) * width + frame.x + x]) continue;
      const index = y * frame.w + x;
      mask[index] = 1;
      if (seed < 0) seed = index;
      active++;
      if (Math.min(x, y, frame.w - 1 - x, frame.h - 1 - y) < gutter) contaminated++;
    }
  }
  if (seed < 0) return { active, contaminated, disconnected: 0 };
  const queue = [seed];
  mask[seed] = 0;
  for (let at = 0; at < queue.length; at++) {
    const x = queue[at]! % frame.w;
    const y = Math.floor(queue[at]! / frame.w);
    for (let ny = Math.max(0, y - 1); ny <= Math.min(frame.h - 1, y + 1); ny++) {
      for (let nx = Math.max(0, x - 1); nx <= Math.min(frame.w - 1, x + 1); nx++) {
        const next = ny * frame.w + nx;
        if (!mask[next]) continue;
        mask[next] = 0;
        queue.push(next);
      }
    }
  }
  return { active, contaminated, disconnected: active - queue.length };
}
