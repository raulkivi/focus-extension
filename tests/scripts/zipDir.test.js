// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { crc32, inflateRawSync } from 'node:zlib';
import { zipDir } from '../../scripts/zipDir.js';

let root;
beforeEach(() => { root = mkdtempSync(path.join(tmpdir(), 'zip-dir-')); });
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** Creates a folder holding `files` in the given order, and returns its path. */
function folder(name, files) {
  const dir = path.join(root, name);
  for (const [file, text] of files) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), text);
  }
  return dir;
}

/** Reads a zip through its central directory, checking each file's size and checksum, as [name, text] pairs. */
function entries(zip) {
  const data = readFileSync(zip);
  const end = data.length - 22; // the end record, as no comment follows it
  expect(data.readUInt32LE(end)).toBe(0x06054b50);
  let at = data.readUInt32LE(end + 16);
  return Array.from({ length: data.readUInt16LE(end + 10) }, () => {
    expect(data.readUInt32LE(at)).toBe(0x02014b50);
    const [packed, size, nameLength] = [data.readUInt32LE(at + 20), data.readUInt32LE(at + 24), data.readUInt16LE(at + 28)];
    const local = data.readUInt32LE(at + 42);
    const name = data.toString('utf8', at + 46, at + 46 + nameLength);
    const start = local + 30 + data.readUInt16LE(local + 26) + data.readUInt16LE(local + 28);
    const content = inflateRawSync(data.subarray(start, start + packed));
    expect([content.length, crc32(content)]).toEqual([size, data.readUInt32LE(at + 16)]);
    at += 46 + nameLength + data.readUInt16LE(at + 30) + data.readUInt16LE(at + 32);
    return [name, content.toString()];
  });
}
const names = (zip) => entries(zip).map(([name]) => name);
const FILES = [['manifest.json', '{}'], ['icons/icon-16.png', 'png'], ['a.js', 'a']];

describe('zipDir', () => {
  it('packs every file, with the manifest at the top level', () => {
    const out = path.join(root, 'out.zip');
    zipDir(folder('dist', FILES), out);
    expect(names(out)).toEqual(['a.js', 'icons/icon-16.png', 'manifest.json']);
  });

  it('keeps the content of every file', () => {
    const out = path.join(root, 'out.zip');
    zipDir(folder('dist', FILES), out);
    expect(Object.fromEntries(entries(out))).toEqual(Object.fromEntries(FILES));
  });

  it('starts afresh, so a file that is gone from the folder is not shipped from an old zip', () => {
    const out = path.join(root, 'out.zip');
    const dir = folder('dist', [...FILES, ['old.js', 'old']]);
    zipDir(dir, out);
    rmSync(path.join(dir, 'old.js'));
    zipDir(dir, out);
    expect(names(out)).not.toContain('old.js');
  });

  // Lets anyone compare a published zip with their own build of the tag.
  it('gives the same bytes for the same files, whatever their dates, modes and order', () => {
    const first = folder('first', FILES);
    const second = folder('second', [...FILES].reverse());
    utimesSync(path.join(second, 'a.js'), new Date('2020-05-05'), new Date('2020-05-05'));
    chmodSync(path.join(second, 'a.js'), 0o600);
    zipDir(first, path.join(root, '1.zip'));
    zipDir(second, path.join(root, '2.zip'));
    expect(readFileSync(path.join(root, '1.zip')).equals(readFileSync(path.join(root, '2.zip')))).toBe(true);
  });
});
