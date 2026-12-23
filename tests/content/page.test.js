import { describe, it, expect } from 'vitest';
import { surfaceForUrl } from '../../src/content/page.js';

describe('surfaceForUrl', () => {
  it.each([
    ['https://www.youtube.com/', 'home'],
    ['https://www.youtube.com/?bp=xyz', 'home'],
    ['https://www.youtube.com/results?search_query=rust', 'search'],
    ['https://www.youtube.com/watch?v=abc', 'watch'],
    ['https://www.youtube.com/@channel', null],
    ['https://www.youtube.com/feed/subscriptions', null],
    ['https://www.youtube.com/shorts/abc', null],
  ])('%s -> %s', (url, surface) => {
    expect(surfaceForUrl(url)).toBe(surface);
  });

  it('returns null for garbage', () => {
    expect(surfaceForUrl('not a url')).toBe(null);
  });
});
