import { describe, it, expect } from 'vitest';
import { releaseInfo } from '../../scripts/releaseInfo.js';

const changelog = `# Changelog

## [Unreleased]

- Not yet.

## [0.3.0] - 2027-01-02

### Fixed

- A thing.

## [0.2.1] - 2026-12-23

- Older.

[0.3.0]: https://example.com
`;
const versions = { 'package.json': '0.3.0', 'static/manifest.json': '0.3.0' };

describe('releaseInfo', () => {
  it('gives the version and that version\'s changelog section', () => {
    expect(releaseInfo({ tag: 'v0.3.0', versions, changelog })).toEqual({ version: '0.3.0', notes: '### Fixed\n\n- A thing.' });
  });

  it('leaves out the link list after the last section', () => {
    const old = { 'package.json': '0.2.1' };
    expect(releaseInfo({ tag: 'v0.2.1', versions: old, changelog }).notes).toBe('- Older.');
  });

  it.each(['0.3.0', 'v0.3', 'v0.3.0-beta', 'v0.3.0;ls', ''])('rejects the tag "%s"', (tag) => {
    expect(() => releaseInfo({ tag, versions, changelog })).toThrow('is not a release tag');
  });

  it('rejects a tag that differs from a file, and names the file', () => {
    expect(() => releaseInfo({ tag: 'v0.3.0', versions: { ...versions, 'static/manifest.json': '0.2.1' }, changelog }))
      .toThrow('static/manifest.json has version 0.2.1, but the tag is v0.3.0');
  });

  it('rejects a version without a changelog section', () => {
    const next = { 'package.json': '0.4.0' };
    expect(() => releaseInfo({ tag: 'v0.4.0', versions: next, changelog })).toThrow('CHANGELOG.md has no section for 0.4.0');
  });
});
