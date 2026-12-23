import { readFileSync } from 'node:fs';

const SIGNATURE = '89504e470d0a1a0a';
const ALPHA_COLOR_TYPES = [4, 6];

/** Width, height and alpha channel from a PNG's IHDR chunk; throws if the file is not a PNG. */
export function pngInfo(file) {
  const buf = readFileSync(file);
  if (buf.subarray(0, 8).toString('hex') !== SIGNATURE) throw new Error(`${file} is not a PNG`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), alpha: ALPHA_COLOR_TYPES.includes(buf[25]) };
}
