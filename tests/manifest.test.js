import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { pngAlphaAt, pngInfo } from './helpers/png.js';

const STATIC = path.resolve('static');
const manifest = JSON.parse(readFileSync(path.join(STATIC, 'manifest.json'), 'utf8'));
const SIZES = ['16', '32', '48', '128'];

describe('manifest content security policy', () => {
  const csp = manifest.content_security_policy?.extension_pages ?? '';

  it('allows only bundled scripts on extension pages', () => {
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toMatch(/unsafe-|https?:|\*/);
  });
});

describe('manifest permissions', () => {
  it('asks for storage only', () => {
    expect(manifest.permissions).toEqual(['storage']);
    expect(manifest.host_permissions).toBeUndefined();
    expect(manifest.optional_permissions).toBeUndefined();
  });
});

describe('manifest icons', () => {
  it.each([
    ['icons', manifest.icons],
    ['action.default_icon', manifest.action?.default_icon],
  ])('%s declares every required size', (_name, icons) => {
    expect(Object.keys(icons ?? {}).sort()).toEqual([...SIZES].sort());
  });

  it.each(SIZES)('%spx icon exists and is a square PNG of that size', (size) => {
    const file = path.join(STATIC, manifest.icons[size]);
    expect(existsSync(file)).toBe(true);
    expect(pngInfo(file)).toMatchObject({ width: Number(size), height: Number(size) });
  });
});

describe('icon padding', () => {
  const icon = (size) => path.join(STATIC, manifest.icons[size]);

  // The Chrome Web Store asks for 96x96 artwork with 16 px of transparent padding per side in the 128 px icon.
  it('keeps 16 px of transparent padding around the 128px artwork', () => {
    for (const [x, y] of [[8, 64], [120, 64], [64, 8], [64, 120], [15, 64], [112, 64], [64, 15], [64, 112]]) {
      expect(pngAlphaAt(icon('128'), x, y), `${x},${y}`).toBe(0);
    }
    for (const [x, y] of [[18, 64], [109, 64], [64, 18], [64, 109], [64, 64]]) {
      expect(pngAlphaAt(icon('128'), x, y), `${x},${y}`).toBe(255);
    }
  });

  // Toolbar icons are tiny; padding would shrink the drawing further.
  it.each(['16', '32', '48'])('lets the %spx icon fill its square', (size) => {
    const n = Number(size);
    for (const [x, y] of [[n / 2, 0], [0, n / 2], [n - 1, n / 2], [n / 2, n - 1]]) {
      expect(pngAlphaAt(icon(size), x, y), `${x},${y}`).toBe(255);
    }
  });
});

describe('icon source', () => {
  const svg = readFileSync(path.resolve('assets/icon.svg'), 'utf8');

  it('draws four focus brackets around a play triangle, not a ring', () => {
    expect(svg.match(/data-part="bracket"/g)).toHaveLength(4);
    expect(svg.match(/data-part="play"/g)).toHaveLength(1);
    expect(svg).not.toContain('<circle');
  });
});
