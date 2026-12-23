// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { HELP_URL } from '../../src/ui/help.js';

const file = (name) => readFileSync(name, 'utf8'); // Vitest runs from the project root.

describe('HELP_URL', () => {
  it('points at the project page named in package.json', () => {
    const { homepage } = JSON.parse(file('package.json'));
    expect(HELP_URL.split('#')[0]).toBe(homepage.split('#')[0]);
  });

  it('targets a heading that exists in the README', () => {
    expect(HELP_URL.split('#')[1]).toBe('how-it-works');
    expect(file('README.md')).toMatch(/^## How it works$/m);
  });
});

// These two pages are static markup, so their links cannot use helpLink().
describe.each(['static/options.html', 'static/welcome.html'])('%s', (page) => {
  it('links to the user guide in a new tab', () => {
    const doc = new DOMParser().parseFromString(file(page), 'text/html');
    const links = [...doc.querySelectorAll('a')].filter((a) => a.getAttribute('href') === HELP_URL);
    expect(links).toHaveLength(1);
    expect(links[0].target).toBe('_blank');
    expect(links[0].rel.split(' ')).toContain('noopener');
  });
});
