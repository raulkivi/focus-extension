import { describe, it, expect, beforeEach } from 'vitest';
import { FeedFilter } from '../../src/content/feedFilter.js';
import { AttributeHider, HIDDEN_ATTR } from '../../src/content/hider.js';
import { createFocusPolicy } from '../../src/core/focusPolicy.js';
import { DEFAULT_SETTINGS } from '../../src/core/settings.js';
import * as yt from '../fixtures/youtube.js';

const HOME = 'https://www.youtube.com/';
const SEARCH = 'https://www.youtube.com/results?search_query=x';
const WATCH = 'https://www.youtube.com/watch?v=1';

const rust = { id: 'r', name: 'Rust', keywords: ['tokio'], enabled: true };
const settings = (over = {}) => ({
  ...DEFAULT_SETTINGS,
  topics: [rust],
  ...over,
  surfaces: { ...DEFAULT_SETTINGS.surfaces, ...(over.surfaces ?? {}) },
});

const NONE = { videos: 0, shelves: 0 };

const hiddenTitles = () =>
  [...document.querySelectorAll(`[${HIDDEN_ATTR}]`)].map((e) => e.querySelector('[title]')?.getAttribute('title') ?? e.tagName.toLowerCase());

describe('FeedFilter', () => {
  let filter;
  beforeEach(() => {
    document.body.innerHTML = '';
    filter = new FeedFilter({
      root: document,
      hider: new AttributeHider(document),
      createPolicy: createFocusPolicy,
    });
  });

  it('hides off-topic home videos and keeps on-topic ones', () => {
    document.body.innerHTML = yt.homePage(yt.richItem('Learn Rust') + yt.richItem('Cat videos') + yt.lockupItem('Tokio tips'));
    filter.setSettings(settings());
    expect(filter.scan(HOME)).toEqual({ videos: 1, shelves: 0 });
    expect(hiddenTitles()).toEqual(['Cat videos']);
  });

  it('filters search results using the description', () => {
    document.body.innerHTML = yt.searchPage(yt.searchResult('Ep 1', 'using tokio') + yt.searchResult('Ep 2', 'gardening'));
    filter.setSettings(settings());
    filter.scan(SEARCH);
    expect(hiddenTitles()).toEqual(['Ep 2']);
  });

  it('keeps home lockup cards whose channel name matches a topic', () => {
    document.body.innerHTML = yt.homePage(yt.richLockupItem('Episode 12', 'Tokio Talks') + yt.richLockupItem('Episode 13', 'Cooking'));
    filter.setSettings(settings());
    filter.scan(HOME);
    expect(hiddenTitles()).toEqual(['Episode 13']);
  });

  it('filters bare lockups in the search results list', () => {
    document.body.innerHTML = yt.searchPage(
      yt.searchSection(yt.searchResult('Ep 1', 'using tokio') + yt.lockupItemCamel('Rust tips') + yt.lockupItemCamel('Gardening')),
    );
    filter.setSettings(settings());
    filter.scan(SEARCH);
    expect(hiddenTitles()).toEqual(['Gardening']);
  });

  it('filters the watch-page sidebar (legacy and lockup items)', () => {
    document.body.innerHTML = watchPage();
    filter.setSettings(settings());
    filter.scan(WATCH);
    expect(hiddenTitles()).toEqual(['Football', 'Gossip']);
  });

  it('hides Shorts shelves and Shorts videos when the shorts surface is on', () => {
    document.body.innerHTML = yt.homePage(yt.richItem('Learn Rust') + yt.shortsShelf() + yt.reelShelf());
    filter.setSettings(settings());
    filter.scan(HOME);
    const tags = [...document.querySelectorAll(`[${HIDDEN_ATTR}]`)].map((e) => e.tagName.toLowerCase());
    expect(tags).toContain('ytd-rich-section-renderer');
    expect(tags).toContain('ytd-reel-shelf-renderer');
    expect(hiddenTitles()).not.toContain('Learn Rust');
  });

  it('counts a Shorts shelf once and not the videos inside it', () => {
    document.body.innerHTML = yt.homePage(yt.shortsShelf() + yt.richItem('Cat videos') + yt.richItem('Gossip'));
    filter.setSettings(settings());
    expect(filter.scan(HOME)).toEqual({ videos: 2, shelves: 1 });
    const hidden = [...document.querySelectorAll(`[${HIDDEN_ATTR}]`)];
    expect(hidden.filter((e) => e.tagName.toLowerCase() === 'ytd-rich-section-renderer')).toHaveLength(1);
    expect(document.querySelector('ytd-rich-shelf-renderer').hasAttribute(HIDDEN_ATTR)).toBe(false);
    expect(document.querySelector('ytd-rich-section-renderer ytd-rich-item-renderer').hasAttribute(HIDDEN_ATTR)).toBe(false);
  });

  it('leaves Shorts alone when the shorts surface is off', () => {
    document.body.innerHTML = yt.homePage(yt.reelShelf());
    filter.setSettings(settings({ surfaces: { shorts: false } }));
    expect(filter.scan(HOME)).toEqual(NONE);
  });

  it('does not filter a surface that is switched off', () => {
    document.body.innerHTML = yt.searchPage(yt.searchResult('Gardening'));
    filter.setSettings(settings({ surfaces: { search: false } }));
    expect(filter.scan(SEARCH)).toEqual(NONE);
  });

  it('hides no videos when there are no active topics (avoids an empty feed)', () => {
    document.body.innerHTML = yt.homePage(yt.richItem('Cat videos'));
    filter.setSettings(settings({ topics: [{ ...rust, enabled: false }] }));
    expect(filter.scan(HOME)).toEqual(NONE);
  });

  describe('channel lists', () => {
    const channel = (name, rule, handle = null) => ({ id: name, name, handle, rule });

    it('hides a blocked channel and keeps an allowed one, whatever the topics say', () => {
      document.body.innerHTML = yt.homePage(yt.richItem('Rust news', 'Clickbait') + yt.richItem('Cooking', 'Friend') + yt.richItem('Cats'));
      filter.setSettings(settings({ channels: [channel('Clickbait', 'block'), channel('Friend', 'allow')] }));
      expect(filter.scan(HOME)).toEqual({ videos: 2, shelves: 0 });
      expect(hiddenTitles()).toEqual(['Rust news', 'Cats']);
    });

    it('hides only blocked channels when no topic is active', () => {
      document.body.innerHTML = yt.homePage(yt.richItem('One', 'Clickbait') + yt.richItem('Two', 'Friend') + yt.richItem('Three'));
      filter.setSettings(settings({ topics: [], channels: [channel('Clickbait', 'block'), channel('Friend', 'allow')] }));
      filter.scan(HOME);
      expect(hiddenTitles()).toEqual(['One']);
    });

    it('applies an entry with a handle in the sidebar, where only the name is shown', () => {
      document.body.innerHTML = yt.watchPage(yt.lockupItemCamel('Rust news', 'Clickbait') + yt.lockupItemCamel('Rust tips', 'Friend'));
      filter.setSettings(settings({ channels: [channel('Clickbait', 'block', '@clickbait')] }));
      filter.scan(WATCH);
      expect(hiddenTitles()).toEqual(['Rust news']);
    });

    it('still hides Shorts of an allowed channel', () => {
      document.body.innerHTML = yt.homePage(yt.richItem('Rust short', 'Friend', '/shorts/1'));
      filter.setSettings(settings({ channels: [channel('Friend', 'allow')] }));
      expect(filter.scan(HOME).videos).toBe(1);
    });

    it('does nothing on a surface that is switched off', () => {
      document.body.innerHTML = yt.homePage(yt.richItem('One', 'Clickbait'));
      filter.setSettings(settings({ surfaces: { home: false }, channels: [channel('Clickbait', 'block')] }));
      expect(filter.scan(HOME)).toEqual(NONE);
    });
  });

  it('keeps a video once the fallback knows its topic, and never asks about Shorts', () => {
    const answers = new Map();
    const asked = [];
    const fallback = { topicFor: (v) => { asked.push(v.title); return answers.get(v.title) ?? null; } };
    filter = new FeedFilter({ root: document, hider: new AttributeHider(document), createPolicy: (s) => createFocusPolicy(s, fallback) });
    document.body.innerHTML = yt.homePage(yt.richItem('Learn Rust') + yt.richItem('Borrow checker') + yt.richItem('A short', 'Someone', '/shorts/1'));
    filter.setSettings(settings());
    expect(filter.scan(HOME).videos).toBe(2);
    answers.set('Borrow checker', 'r');
    expect(filter.scan(HOME).videos).toBe(1);
    expect(hiddenTitles()).toEqual(['A short']);
    expect(asked).toEqual(['Borrow checker', 'Borrow checker']);
  });

  it('skips items that have not rendered a title yet', () => {
    document.body.innerHTML = yt.homePage('<ytd-rich-item-renderer></ytd-rich-item-renderer>');
    filter.setSettings(settings());
    expect(filter.scan(HOME)).toEqual(NONE);
  });

  it('does not touch pages that are not recommendation surfaces', () => {
    document.body.innerHTML = yt.homePage(yt.richItem('Cat videos'));
    filter.setSettings(settings());
    expect(filter.scan('https://www.youtube.com/@somechannel')).toEqual(NONE);
  });

  it('restores everything when disabled', () => {
    document.body.innerHTML = yt.homePage(yt.richItem('Cat videos') + yt.reelShelf());
    filter.setSettings(settings());
    expect(filter.scan(HOME)).toEqual({ videos: 1, shelves: 1 });
    filter.setSettings(settings({ enabled: false }));
    expect(filter.scan(HOME)).toEqual(NONE);
    expect(document.querySelectorAll(`[${HIDDEN_ATTR}]`)).toHaveLength(0);
  });

  it('re-evaluates recycled elements whose content changed', () => {
    document.body.innerHTML = yt.homePage(yt.richItem('Cat videos'));
    filter.setSettings(settings());
    filter.scan(HOME);
    const item = document.querySelector('ytd-rich-item-renderer');
    item.querySelector('#video-title').textContent = 'Rust news';
    item.querySelector('#video-title-link').setAttribute('title', 'Rust news');
    expect(filter.scan(HOME)).toEqual(NONE);
  });

  it('shows videos again when a matching topic is added', () => {
    document.body.innerHTML = yt.homePage(yt.richItem('Chess openings'));
    filter.setSettings(settings());
    expect(filter.scan(HOME)).toEqual({ videos: 1, shelves: 0 });
    filter.setSettings(settings({ topics: [rust, { id: 'c', name: 'Chess', keywords: [], enabled: true }] }));
    expect(filter.scan(HOME)).toEqual(NONE);
  });
});

function watchPage() {
  return yt.watchPage(yt.compactItem('Rust 2026') + yt.compactItem('Football') + yt.lockupItem('Gossip') + yt.lockupItem('Tokio'));
}
