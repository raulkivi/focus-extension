// Guards the properties that make the release build trustworthy (docs/architecture.md, "Release build").
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const DIR = path.resolve('.github/workflows');
const read = (name) => (existsSync(path.join(DIR, name)) ? readFileSync(path.join(DIR, name), 'utf8') : '');
const release = read('release.yml');

/** The text of one job: from its two-space-indented key to the next one. */
const job = (name) => release.split(/^(?= {2}[\w-]+:$)/m).find((part) => part.startsWith(`  ${name}:\n`)) ?? '';

describe.each(readdirSync(DIR))('workflow %s', (name) => {
  it('pins every action to a commit', () => {
    const used = [...read(name).matchAll(/uses: (\S+)/g)].map((m) => m[1]).filter((action) => !action.startsWith('./'));
    for (const action of used) expect(action).toMatch(/@[0-9a-f]{40}$/);
  });

  it('gives the token read access by default', () => {
    expect(read(name)).toMatch(/^permissions:\n {2}contents: read\n/m);
  });
});

describe('release workflow', () => {
  it('runs for version tags only, after the CI checks', () => {
    expect(release).toMatch(/^on:\n {2}push:\n {4}tags: \['v\*'\]\n\n/m);
    expect(job('checks')).toContain('uses: ./.github/workflows/ci.yml');
    expect(job('package')).toContain('needs: checks');
    expect(job('publish')).toContain('needs: package');
  });

  it('gives write access only to the job that runs no code from npm or the repository', () => {
    expect(release.match(/: write/g)).toHaveLength(1);
    expect(job('publish')).toContain('contents: write');
    expect(job('publish')).not.toMatch(/npm|node |checkout/);
  });

  it('puts no expression inside a script, so a tag name cannot inject commands', () => {
    const scripts = release.split('\n').filter((line) => /^\s*(- )?run:|^ {10}\S/.test(line)).filter((line) => !/^\s*[A-Z_]+: /.test(line));
    expect(scripts.length).toBeGreaterThan(0);
    for (const line of scripts) expect(line).not.toContain('${{');
  });

  it('leaves publishing to the owner', () => {
    expect(job('publish')).toContain('--draft');
  });
});
