// The product name must not start with Google's trademark (docs/store/listing.md, "Name decision").
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const manifest = JSON.parse(readFileSync('static/manifest.json', 'utf8'));
const filesIn = (dir) => readdirSync(dir, { recursive: true }).filter((f) => /\.(js|html|json)$/.test(f)).map((f) => path.join(dir, f));

describe('product name', () => {
  it('is Focus in the store and on the toolbar', () => {
    expect(manifest.name).toBe('Focus');
    expect(manifest.action.default_title).toBe(manifest.name);
  });

  it.each([...filesIn('src'), ...filesIn('static'), 'README.md', 'docs/store/privacy.md'])('%s does not use the old name', (file) => {
    expect(readFileSync(file, 'utf8')).not.toContain('YouTube Focus');
  });
});
