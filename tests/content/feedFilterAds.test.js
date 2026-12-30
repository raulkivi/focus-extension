// Ads in the feeds follow the same rules as videos. An ad whose title cannot be read matches no topic.
import { describe, it, expect, beforeEach } from 'vitest';
import { FeedFilter } from '../../src/content/feedFilter.js';
import { AttributeHider, HIDDEN_ATTR } from '../../src/content/hider.js';
import { createFocusPolicy } from '../../src/core/focusPolicy.js';
import { DEFAULT_SETTINGS } from '../../src/core/settings.js';
import * as yt from '../fixtures/youtube.js';

const HOME = 'https://www.youtube.com/';
const SEARCH = 'https://www.youtube.com/results?search_query=x';
const WATCH = 'https://www.youtube.com/watch?v=1';
const RUST = { id: 'r', name: 'Rust', keywords: [], enabled: true, humanOnly: false };

describe('ads in the feeds', () => {
  let filter;
  beforeEach(() => {
    document.body.innerHTML = '';
    filter = new FeedFilter({ root: document, hider: new AttributeHider(document), createPolicy: createFocusPolicy });
  });

  const scan = (html, url, over = {}) => {
    document.body.innerHTML = html;
    filter.setSettings({ ...DEFAULT_SETTINGS, topics: [RUST], ...over });
    return filter.scan(url);
  };
  const hidden = () => [...document.querySelectorAll(`[${HIDDEN_ATTR}]`)].map((e) => e.localName);
  const allAds = yt.adHeadline('Cheap flights') + yt.imageAd();

  it.each([
    ['home', HOME, yt.homePage(yt.richItem('Learn Rust') + yt.richAd(yt.adHeadline('Cheap flights'))), 'ytd-rich-item-renderer'],
    ['home, above the feed', HOME, yt.homePage(`<div id="masthead-ad">${yt.adSlot(yt.adHeadline('Cheap flights'))}</div>`), 'ytd-ad-slot-renderer'],
    ['search', SEARCH, yt.searchPage(yt.searchSection(yt.searchResult('Rust') + yt.adSlot(yt.promotedVideo('Cheap flights')))), 'ytd-ad-slot-renderer'],
    ['the sidebar', WATCH, yt.watchPage(yt.compactItem('Rust') + yt.adSlot(yt.adHeadline('Cheap flights'))), 'ytd-ad-slot-renderer'],
  ])('hides an off-topic ad: %s', (_place, url, html, element) => {
    expect(scan(html, url)).toEqual({ videos: 1, shelves: 0 });
    expect(hidden()).toEqual([element]);
  });

  it('keeps an ad that matches a topic', () => {
    scan(yt.homePage(yt.richAd(yt.adHeadline('Rust course')) + yt.richAd(yt.promotedVideo('Rust jobs'))), HOME);
    expect(hidden()).toEqual([]);
  });

  it('applies the channel lists to the advertiser', () => {
    const html = yt.homePage(yt.richAd(yt.adHeadline('Rust hosting')) + yt.richAd(yt.adHeadline('Flights', { advertiser: 'Jon' })));
    const channel = (name, rule) => ({ id: name, name, handle: null, rule });
    scan(html, HOME, { channels: [channel('Bluehost', 'block'), channel('Jon', 'allow')] });
    expect(document.querySelectorAll('ytd-rich-item-renderer')[0].hasAttribute(HIDDEN_ATTR)).toBe(true);
    expect(hidden()).toHaveLength(1);
  });

  it('does not match a topic on the small print', () => {
    scan(yt.homePage(yt.richAd(yt.adHeadline('One price', { text: 'Rust, Go and more' }))), HOME);
    expect(hidden()).toEqual(['ytd-rich-item-renderer']);
  });

  it('hides an ad whose title cannot be read', () => {
    scan(yt.homePage(yt.richAd(yt.imageAd())), HOME);
    expect(hidden()).toEqual(['ytd-rich-item-renderer']);
  });

  it('counts an ad once when it is built like a sidebar video', () => {
    expect(scan(yt.watchPage(yt.adSlot(yt.lockupItem('Cheap flights'))), WATCH)).toEqual({ videos: 1, shelves: 0 });
    expect(hidden()).toEqual(['ytd-ad-slot-renderer']);
  });

  it('ignores an empty slot', () => {
    expect(scan(yt.watchPage('<ytd-ad-slot-renderer></ytd-ad-slot-renderer>'), WATCH).videos).toBe(0);
  });

  it.each([
    ['no topic is active', { topics: [] }],
    ['only a channel is blocked', { topics: [], channels: [{ id: 'c', name: 'Bait', handle: null, rule: 'block' }] }],
    ['filtering is off', { enabled: false }],
    ['the page is switched off', { surfaces: { ...DEFAULT_SETTINGS.surfaces, watch: false } }],
  ])('leaves ads alone when %s', (_case, over) => {
    scan(yt.watchPage(yt.adSlot(allAds)), WATCH, over);
    expect(hidden()).toEqual([]);
  });

  it('leaves the ads around the player alone', () => {
    scan(`<ytd-watch-flexy><div id="player-ads">${yt.adSlot(allAds)}</div></ytd-watch-flexy>`, WATCH);
    expect(hidden()).toEqual([]);
  });
});
