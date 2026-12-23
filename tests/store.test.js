// Keeps the Chrome Web Store material in docs/store/ in step with the extension.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { pngInfo } from './helpers/png.js';

const STORE = path.resolve('docs/store');
const IMAGES = path.join(STORE, 'images');
const manifest = JSON.parse(readFileSync('static/manifest.json', 'utf8'));
const read = (name) => (existsSync(path.join(STORE, name)) ? readFileSync(path.join(STORE, name), 'utf8') : '');
const listing = read('listing.md');
const privacy = read('privacy.md');

// Limits from developer.chrome.com (sources in listing.md).
const MAX_NAME = 75;
const MAX_SUMMARY = 132;
const MAX_KEYWORD_USES = 4;

/** The ready-to-paste text: the first fenced block under the heading `title`, or '' when missing. */
function field(title) {
  const start = listing.split('\n').findIndex((line) => /^#+ /.test(line) && line.replace(/^#+ /, '') === title);
  if (start < 0) return '';
  const section = listing.split('\n').slice(start + 1).join('\n').split(/^#+ /m)[0];
  return /^```text\n([\s\S]*?)\n```$/m.exec(section)?.[1].trim() ?? '';
}

describe('store listing text', () => {
  it('uses the manifest name, within the limit', () => {
    expect(field('Name')).toBe(manifest.name);
    expect(manifest.name.length).toBeLessThanOrEqual(MAX_NAME);
  });

  it('uses the manifest description as the summary, within the limit', () => {
    expect(field('Summary')).toBe(manifest.description);
    expect(manifest.description.length).toBeLessThanOrEqual(MAX_SUMMARY);
  });

  it.each(['Detailed description', 'Category', 'Language', 'Single purpose', 'Remote code'])('fills in "%s"', (title) => {
    expect(field(title)).not.toBe('');
  });

  it('covers the optional labels and the on-device AI', () => {
    const description = field('Detailed description');
    expect(description).toMatch(/label/i);
    expect(description).toMatch(/built-in AI/);
    expect(description).toMatch(/off by default/i);
    expect(description).not.toContain('not meaning');
    expect(field('Remote code')).toMatch(/AI/);
    expect(field('Justification: `https://www.youtube.com/*`')).toMatch(/label/);
  });

  it('does not repeat the brand name in the description (keyword spam policy)', () => {
    const uses = field('Detailed description').match(/youtube/gi) ?? [];
    expect(uses.length).toBeGreaterThan(0);
    expect(uses.length).toBeLessThanOrEqual(MAX_KEYWORD_USES);
  });
});

describe('store permission justifications', () => {
  const requested = [
    ...(manifest.permissions ?? []),
    ...(manifest.optional_permissions ?? []),
    ...(manifest.host_permissions ?? []),
    ...(manifest.optional_host_permissions ?? []),
    ...manifest.content_scripts.flatMap((script) => script.matches),
  ];

  it.each(requested)('justifies %s', (permission) => {
    expect(field(`Justification: \`${permission}\``)).not.toBe('');
  });

  it('justifies nothing the manifest does not request', () => {
    const justified = [...listing.matchAll(/^#+ Justification: `(.+)`$/gm)].map((match) => match[1]);
    expect(justified.sort()).toEqual([...new Set(requested)].sort());
  });
});

describe('store privacy statement', () => {
  it('names where settings are stored and every site the extension runs on', () => {
    expect(privacy).toContain('chrome.storage.sync');
    for (const match of manifest.content_scripts.flatMap((script) => script.matches)) {
      expect(privacy).toContain(new URL(match.replace('*', '')).host);
    }
  });

  it('says what the on-device AI reads and what labels reveal', () => {
    expect(privacy).toMatch(/title and channel name[\s\S]*built-in AI/);
    expect(privacy).toMatch(/on your computer/);
    expect(privacy).toMatch(/label[\s\S]*topic names/);
    expect(privacy).toMatch(/label and AI switches/);
  });

  it('has no email address', () => {
    expect(privacy).not.toBe('');
    expect(privacy).not.toMatch(/[\w.+-]+@[\w-]+\.\w+/);
  });
});

describe('store images', () => {
  const files = existsSync(IMAGES) ? readdirSync(IMAGES).sort() : [];
  const screenshots = files.filter((name) => name.startsWith('screenshot-'));

  it('has 3 to 5 screenshots and the promo tiles, and no other files', () => {
    expect(screenshots.length).toBeGreaterThanOrEqual(3);
    expect(screenshots.length).toBeLessThanOrEqual(5);
    expect(files.filter((name) => !screenshots.includes(name))).toEqual(['promo-marquee.png', 'promo-small.png']);
  });

  it.each([
    ...screenshots.map((name) => [name, 1280, 800]),
    ['promo-small.png', 440, 280],
    ['promo-marquee.png', 1400, 560],
  ])('%s is %i x %i without transparency and is described in listing.md', (name, width, height) => {
    expect(pngInfo(path.join(IMAGES, name))).toEqual({ width, height, alpha: false });
    expect(listing).toContain(`images/${name}`);
  });
});
