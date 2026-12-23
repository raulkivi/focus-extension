import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

const SIGNATURE = '89504e470d0a1a0a';
const ALPHA_COLOR_TYPES = [4, 6];

/** Width, height and alpha channel from a PNG's IHDR chunk; throws if the file is not a PNG. */
export function pngInfo(file) {
  const buf = readFileSync(file);
  if (buf.subarray(0, 8).toString('hex') !== SIGNATURE) throw new Error(`${file} is not a PNG`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), alpha: ALPHA_COLOR_TYPES.includes(buf[25]) };
}

/**
 * Alpha (0 to 255) of one pixel of an 8-bit RGBA PNG. Decodes the whole image; meant for small icons.
 * Throws for other PNG kinds, so a test cannot pass on a file it did not read.
 */
export function pngAlphaAt(file, x, y) {
  const buf = readFileSync(file);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (buf[24] !== 8 || buf[25] !== 6 || buf[28] !== 0) throw new Error(`${file} is not an 8-bit RGBA, non-interlaced PNG`);
  const parts = [];
  for (let at = 8; at < buf.length;) {
    const length = buf.readUInt32BE(at);
    if (buf.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(buf.subarray(at + 8, at + 8 + length));
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * 4;
  const rows = [];
  for (let row = 0; row < height; row += 1) {
    const filter = raw[row * (stride + 1)];
    const line = Buffer.from(raw.subarray(row * (stride + 1) + 1, (row + 1) * (stride + 1)));
    const up = rows[row - 1];
    for (let i = 0; i < stride; i += 1) {
      const a = i >= 4 ? line[i - 4] : 0;
      const b = up ? up[i] : 0;
      const c = up && i >= 4 ? up[i - 4] : 0;
      const predicted = () => { const p = a + b - c; const pa = Math.abs(p - a); const pb = Math.abs(p - b); const pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };
      line[i] = (line[i] + [0, a, b, (a + b) >> 1, predicted()][filter]) & 255;
    }
    rows.push(line);
  }
  return rows[y][x * 4 + 3];
}
