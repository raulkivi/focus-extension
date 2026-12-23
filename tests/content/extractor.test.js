import { describe, it, expect } from 'vitest';
import { extractVideo } from '../../src/content/extractor.js';
import * as yt from '../fixtures/youtube.js';

function el(html) {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.firstElementChild;
}

describe('extractVideo', () => {
  it('reads a home-feed rich item', () => {
    expect(extractVideo(el(yt.richItem('Learn Rust', 'Rusty')))).toEqual({
      title: 'Learn Rust', channel: 'Rusty', handle: null, description: '', isShort: false, videoId: null,
    });
  });

  it('reads the new lockup layout (first metadata text is the channel)', () => {
    const v = extractVideo(el(yt.lockupItem('Tokio deep dive', 'Async Corner')));
    expect(v.title).toBe('Tokio deep dive');
    expect(v.channel).toBe('Async Corner');
  });

  it('reads the camelCase lockup layout (first metadata text is the channel)', () => {
    const v = extractVideo(el(yt.lockupItemCamel('Rust for Dummies', "Let's Get Rusty")));
    expect(v).toMatchObject({ title: 'Rust for Dummies', channel: "Let's Get Rusty", isShort: false });
  });

  it.each([
    ['/@Fireship', '@fireship'],
    ['/@Fireship/videos', '@fireship'],
    ['/@%D0%BA%D0%B0%D0%BD%D0%B0%D0%BB', '@канал'],
    ['/@bad%', null],
    ['/channel/UC123', null],
  ])('reads the handle from the channel link %s', (href, handle) => {
    expect(extractVideo(el(yt.searchResult('Rust', '', '/watch?v=1', { name: 'Fireship', href }))))
      .toMatchObject({ channel: 'Fireship', handle });
  });

  it('reads a search result with its description snippet', () => {
    const v = extractVideo(el(yt.searchResult('Episode 4', 'all about pytorch')));
    expect(v).toMatchObject({ title: 'Episode 4', channel: 'Search Channel', description: 'all about pytorch' });
  });

  it('reads a legacy compact sidebar item', () => {
    expect(extractVideo(el(yt.compactItem('Sidebar vid'))).title).toBe('Sidebar vid');
  });

  it('flags Shorts by their link', () => {
    expect(extractVideo(el(yt.richItem('Short one', 'X', '/shorts/123'))).isShort).toBe(true);
  });

  describe('videoId', () => {
    const itemWithHref = (href) => el(yt.richItem('Some title', 'Channel', href));

    it('reads the id from a relative watch link', () => {
      expect(extractVideo(itemWithHref('/watch?v=kEH068xLGMU')).videoId).toBe('kEH068xLGMU');
    });

    it('reads the id from an absolute watch link', () => {
      expect(extractVideo(itemWithHref('https://www.youtube.com/watch?v=kEH068xLGMU')).videoId).toBe('kEH068xLGMU');
    });

    it('ignores the other parameters of the link', () => {
      expect(extractVideo(itemWithHref('/watch?v=kEH068xLGMU&t=10s&list=PL1')).videoId).toBe('kEH068xLGMU');
    });

    it('is null without a watch link', () => {
      expect(extractVideo(el(yt.richItem('Some title', 'Channel', '/shorts/kEH068xLGMU'))).videoId).toBe(null);
    });

    it.each([
      ['a 10-character id', '/watch?v=kEH068xLGM'],
      ['a 12-character id', '/watch?v=kEH068xLGMUX'],
      ['an id with a percent sign', '/watch?v=kEH068%25LGMU'],
      ['an id with a space', '/watch?v=kEH068%20LGMU'],
      ['a malformed href', 'http://['],
    ])('is null for %s', (_name, href) => {
      expect(extractVideo(itemWithHref(href)).videoId).toBe(null);
    });
  });

  it('returns null while the item has not rendered its title yet', () => {
    expect(extractVideo(el('<ytd-rich-item-renderer><div></div></ytd-rich-item-renderer>'))).toBe(null);
  });
});
