// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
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
const names = (zip) => execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).trim().split('\n');
const FILES = [['manifest.json', '{}'], ['icons/icon-16.png', 'png'], ['a.js', 'a']];

describe('zipDir', () => {
  it('packs every file, with the manifest at the top level', () => {
    const out = path.join(root, 'out.zip');
    zipDir(folder('dist', FILES), out);
    expect(names(out)).toEqual(['a.js', 'icons/icon-16.png', 'manifest.json']);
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
