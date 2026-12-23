import { describe, it, expect, beforeEach } from 'vitest';
import { sampleSurface, assessSample } from '../../scripts/selectorHealth.js';
import * as yt from '../fixtures/youtube.js';

const sample = (surface, html) => {
  document.body.innerHTML = html;
  return sampleSurface(document, surface);
};
const healthy = { surface: 'search', items: 10, withTitle: 10, withChannel: 10, withChannelLink: 10, uncovered: [] };

beforeEach(() => { document.body.innerHTML = ''; });

describe('sampleSurface', () => {
  it('counts items whose title and channel can be read', () => {
    const s = sample('home', yt.homePage(yt.richItem('Learn Rust') + yt.richLockupItem('Tokio', 'Async')));
    expect(s).toEqual({ surface: 'home', items: 2, withTitle: 2, withChannel: 2, withChannelLink: 0, uncovered: [] });
  });

  it('counts items that link to their channel by handle or id', () => {
    const link = (href) => `<ytd-video-renderer><a id="video-title" href="/watch?v=1">T</a><a href="${href}">C</a></ytd-video-renderer>`;
    expect(sample('search', yt.searchPage(link('/@rusty') + link('/channel/UC1') + link('/playlist?list=1'))).withChannelLink).toBe(2);
  });

  it('counts an item without readable metadata as unread', () => {
    const s = sample('search', yt.searchPage('<ytd-video-renderer><b class="new-title">Rust</b></ytd-video-renderer>'));
    expect(s).toMatchObject({ items: 1, withTitle: 0, withChannel: 0 });
  });

  it('reports video links outside every known item once per video, with their custom-element ancestor', () => {
    const s = sample('watch', yt.watchPage(
      '<yt-new-card><a href="/watch?v=n1"></a><h3><a href="/watch?v=n1&t=5">New</a></h3></yt-new-card>' + yt.compactItem('Known')));
    expect(s.uncovered).toEqual([{ video: 'n1', element: 'yt-new-card' }]);
  });

  it('ignores video links in Shorts shelves and outside the surface', () => {
    const s = sample('search', '<a href="/watch?v=out"></a>' + yt.searchPage(
      '<grid-shelf-view-model><a href="/watch?v=s"></a></grid-shelf-view-model>' + yt.searchResult('Known')));
    expect(s.uncovered).toEqual([]);
  });
});

describe('the watch page channel', () => {
  const owner = { name: 'Fireship', href: '/@Fireship' };

  it('is sampled on the watch surface only', () => {
    expect(sample('watch', yt.watchPage(yt.compactItem('A'), owner)).pageChannel).toBe(true);
    expect(sample('watch', yt.watchPage(yt.compactItem('A'))).pageChannel).toBe(false);
    expect(sample('search', yt.searchPage(yt.searchResult('A')))).not.toHaveProperty('pageChannel');
  });

  it('fails the check when it cannot be read', () => {
    expect(assessSample({ ...healthy, surface: 'watch', pageChannel: true }).status).toBe('ok');
    expect(assessSample({ ...healthy, surface: 'watch', pageChannel: false }))
      .toEqual({ status: 'broken', problems: ['The channel of the video being watched could not be read'] });
  });
});

describe('assessSample', () => {
  it('passes a healthy sample', () => {
    expect(assessSample(healthy)).toEqual({ status: 'ok', problems: [] });
  });

  it('tolerates a few unread items, such as ads and placeholders', () => {
    expect(assessSample({ ...healthy, withTitle: 8, withChannel: 8 }).status).toBe('ok');
  });

  it.each([
    ['titles', { withTitle: 7 }, /title.*7 of 10/],
    ['channels', { withChannel: 7 }, /channel.*7 of 10/],
    ['uncovered videos', { uncovered: [{ video: 'n1', element: 'yt-new-card' }] }, /1 video.*yt-new-card/],
  ])('fails on %s', (_name, change, message) => {
    const { status, problems } = assessSample({ ...healthy, ...change });
    expect(status).toBe('broken');
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(message);
  });

  it('is inconclusive, never ok, when the page shows no videos at all', () => {
    const { status, problems } = assessSample({ ...healthy, items: 0, withTitle: 0, withChannel: 0 });
    expect(status).toBe('inconclusive');
    expect(problems[0]).toMatch(/no videos/i);
  });
});
