import { describe, it, expect, beforeEach } from 'vitest';
import { sampleSurface, assessSample, assessAiLabel } from '../../scripts/selectorHealth.js';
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

  it('leaves ads out of the counts', () => {
    const s = sample('home', yt.homePage(yt.richItem('Learn Rust') + yt.richAd(yt.imageAd())));
    expect(s).toMatchObject({ items: 1, withTitle: 1 });
    expect(sample('search', yt.searchPage(yt.adSlot(yt.promotedVideo('Flights')))).uncovered).toEqual([]);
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

  it('tolerates a few unread items, such as placeholders', () => {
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

describe('assessAiLabel', () => {
  const labelled = (id) => ({ id, labelled: true });
  const plain = (id) => ({ id, labelled: false });
  const failed = (id, error) => ({ id, error });

  it('is ok when at least one known labelled video shows the marker', () => {
    expect(assessAiLabel([labelled('a'), plain('b'), plain('c')]))
      .toEqual({ surface: 'ai-label', status: 'ok', problems: [], checked: 3, labelled: 1 });
  });

  it('is ok when every sample is labelled', () => {
    expect(assessAiLabel([labelled('a'), labelled('b')])).toMatchObject({ status: 'ok', labelled: 2, checked: 2 });
  });

  it('is broken when at least two were checked and none shows the marker', () => {
    expect(assessAiLabel([plain('a'), plain('b'), plain('c')])).toEqual({
      surface: 'ai-label',
      status: 'broken',
      problems: ['None of 3 videos known to be labelled shows the AI label marker; YouTube may have reworded it'],
      checked: 3,
      labelled: 0,
    });
  });

  it('is broken with exactly two checked, unlabelled videos', () => {
    expect(assessAiLabel([plain('a'), plain('b')]).status).toBe('broken');
  });

  it('is inconclusive with only one checked, unlabelled video', () => {
    expect(assessAiLabel([plain('a')])).toEqual({
      surface: 'ai-label',
      status: 'inconclusive',
      problems: ['Too few sample videos could be read'],
      checked: 1,
      labelled: 0,
    });
  });

  it('does not count errored samples as checked, so they cannot make the result broken', () => {
    const result = assessAiLabel([plain('a'), failed('b', 'HTTP 404')]);
    expect(result).toMatchObject({ status: 'inconclusive', checked: 1 });
    expect(result.problems).toEqual(['b: HTTP 404', 'Too few sample videos could be read']);
  });

  it('is broken from two checked unlabelled videos even when others errored', () => {
    const result = assessAiLabel([plain('a'), plain('b'), failed('c', 'HTTP 404')]);
    expect(result).toMatchObject({ status: 'broken', checked: 2, labelled: 0 });
    expect(result.problems).toEqual([
      'None of 2 videos known to be labelled shows the AI label marker; YouTube may have reworded it',
    ]);
  });

  it('is ok when a labelled video is found next to errors', () => {
    expect(assessAiLabel([labelled('a'), failed('b', 'boom')]))
      .toMatchObject({ status: 'ok', problems: [], checked: 1, labelled: 1 });
  });

  it('is inconclusive when every sample errored, listing each error', () => {
    expect(assessAiLabel([failed('a', 'HTTP 429'), failed('b', 'network down')])).toEqual({
      surface: 'ai-label',
      status: 'inconclusive',
      problems: ['a: HTTP 429', 'b: network down', 'Too few sample videos could be read'],
      checked: 0,
      labelled: 0,
    });
  });

  it('is inconclusive for an empty array, without throwing', () => {
    expect(assessAiLabel([])).toEqual({
      surface: 'ai-label',
      status: 'inconclusive',
      problems: ['Too few sample videos could be read'],
      checked: 0,
      labelled: 0,
    });
  });
});
