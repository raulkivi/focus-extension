import { execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const DATE = new Date('2000-01-01T00:00:00Z');

/**
 * Packs the files of `dir` into a new zip at `out`, replacing an old one. Names are sorted, and dates and modes fixed,
 * so the same files give the same bytes (with the same `zip` program) and a release can be compared with a local build.
 */
export function zipDir(dir, out) {
  const files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)))
    .sort();
  const staging = mkdtempSync(path.join(tmpdir(), 'zip-'));
  try {
    for (const file of files) {
      const copy = path.join(staging, file);
      mkdirSync(path.dirname(copy), { recursive: true });
      copyFileSync(path.join(dir, file), copy);
      chmodSync(copy, 0o644);
      utimesSync(copy, DATE, DATE);
    }
    rmSync(out, { force: true }); // `zip` would add to an existing archive and keep files that are gone
    execFileSync('zip', ['-X', '-q', path.resolve(out), '-@'], {
      cwd: staging, input: `${files.join('\n')}\n`, env: { ...process.env, TZ: 'UTC' }, stdio: ['pipe', 'inherit', 'inherit'],
    });
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}
