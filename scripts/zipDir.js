import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';

const DATE = ((2000 - 1980) << 9) | (1 << 5) | 1; // 2000-01-01 in the zip (MS-DOS) format, at 00:00
const MODE = 0o100644; // a regular file, rw-r--r--

/** A record of little-endian fields, each given as [bytes, value]. */
function record(fields) {
  const out = Buffer.alloc(fields.reduce((sum, [size]) => sum + size, 0));
  let at = 0;
  for (const [size, value] of fields) at = out.writeUIntLE(value, at, size);
  return out;
}

/**
 * Packs the files of `dir` into a new zip at `out`, replacing an old one. Names are sorted, and dates and modes fixed,
 * so the same files give the same bytes (with the same Node version) and a release can be compared with a local build.
 * Written here because Windows has no `zip` program. No ZIP64: the extension is far below its limits.
 */
export function zipDir(dir, out) {
  const files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
    .sort();
  const body = [];
  const directory = [];
  let offset = 0;
  for (const file of files) {
    const content = readFileSync(path.join(dir, file));
    const packed = deflateRawSync(content, { level: 9 });
    const name = Buffer.from(file, 'utf8');
    // Version needed, UTF-8 names, deflate, time, date, checksum, sizes, name length, extra length.
    const common = [[2, 20], [2, 0x0800], [2, 8], [2, 0], [2, DATE], [4, crc32(content)],
      [4, packed.length], [4, content.length], [2, name.length], [2, 0]];
    const local = Buffer.concat([record([[4, 0x04034b50], ...common]), name, packed]);
    directory.push(record([[4, 0x02014b50], [2, (3 << 8) | 20], ...common, // made on Unix, so the mode counts
      [2, 0], [2, 0], [2, 0], [4, MODE * 0x10000], [4, offset]]), name);
    body.push(local);
    offset += local.length;
  }
  const size = directory.reduce((sum, part) => sum + part.length, 0);
  const end = record([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, offset], [2, 0]]);
  writeFileSync(out, Buffer.concat([...body, ...directory, end]));
}
