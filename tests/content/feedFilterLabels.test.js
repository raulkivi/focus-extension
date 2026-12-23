import { describe, it, expect, beforeEach, vi } from 'vitest';
import { FeedFilter } from '../../src/content/feedFilter.js';
import { AttributeHider, HIDDEN_ATTR } from '../../src/content/hider.js';
import { AttributeLabeler, LABEL_ATTR } from '../../src/content/labeler.js';
import { createFocusPolicy } from '../../src/core/focusPolicy.js';
import { DEFAULT_SETTINGS } from '../../src/core/settings.js';
import * as yt from '../fixtures/youtube.js';

const HOME = 'https://www.youtube.com/';
const SEARCH = 'https://www.youtube.com/results?search_query=x';
const WATCH = 'https://www.youtube.com/watch?v=1';

const rust = { id: 'r', name: 'Rust', keywords: ['tokio'], enabled: true };
const channel = (name, rule) => ({ id: name, name, handle: null, rule });
const settings = ({ surfaces, ...over } = {}) => ({
  ...DEFAULT_SETTINGS, topics: [rust], videoLabels: true, ...over,
  surfaces: { ...DEFAULT_SETTINGS.surfaces, ...surfaces },
});

const labels = () => [...document.querySelectorAll(`[${LABEL_ATTR}]`)].map((e) => e.getAttribute(LABEL_ATTR));

describe('FeedFilter video labels', () => {
  let filter;
  const build = (createPolicy = createFocusPolicy) => new FeedFilter({
    root: document, hider: new AttributeHider(document), labeler: new AttributeLabeler(document), createPolicy,
  });
  const scan = (s, url = HOME) => {
    filter.setSettings(s);
    return filter.scan(url);
  };
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    filter = build();
  });

  it('labels each home video with the reason it stays or goes', () => {
    document.body.innerHTML = yt.homePage(
      yt.richItem('Tokio tips') + yt.richItem('Cooking', 'Friend') + yt.richItem('Rust news', 'Clickbait')
      + yt.richLockupItem('Cats', 'Meow') + yt.richItem('Rust short', 'Friend', '/shorts/1'));
    scan(settings({ channels: [channel('Friend', 'allow'), channel('Clickbait', 'block')] }));
    expect(labels()).toEqual(['Rust', 'Channel you always show', 'Channel you always hide', 'No topic matches', 'Short']);
  });

  it('labels search results and sidebar videos', () => {
    document.body.innerHTML = yt.searchPage(yt.searchResult('Ep 1', 'using tokio') + yt.searchSection(yt.lockupItemCamel('Gardening')));
    scan(settings(), SEARCH);
    expect(labels()).toEqual(['Rust', 'No topic matches']);
    document.body.innerHTML = yt.watchPage(yt.compactItem('Rust 2026') + yt.lockupItemCamel('Gossip'));
    scan(settings(), WATCH);
    expect(labels()).toEqual(['Rust', 'No topic matches']);
  });

  it('changes nothing but the labels: with the setting off the page is as before', () => {
    document.body.innerHTML = yt.homePage(yt.richItem('Learn Rust') + yt.richItem('Cats'));
    const counts = scan(settings({ videoLabels: false }));
    const before = document.documentElement.outerHTML;
    expect(before).not.toContain('data-youtube-focus-label');
    expect(scan(settings())).toEqual(counts);
    expect(labels()).toHaveLength(2);
    scan(settings({ videoLabels: false }));
    expect(document.documentElement.outerHTML).toBe(before);
  });

  it.each([
    ['focus is off or paused', settings({ enabled: false }), HOME],
    ['the page is no surface', settings(), 'https://www.youtube.com/@someone'],
    ['the surface is switched off', settings({ surfaces: { home: false } }), HOME],
  ])('removes the labels when %s', (_name, next, url) => {
    document.body.innerHTML = yt.homePage(yt.richItem('Learn Rust') + yt.richItem('Cats'));
    scan(settings());
    expect(labels()).toHaveLength(2);
    scan(next, url);
    expect(labels()).toEqual([]);
  });

  it('updates a recycled element, and clears it while its new title is missing', () => {
    document.body.innerHTML = yt.homePage(yt.richItem('Learn Rust'));
    scan(settings());
    const item = document.querySelector('ytd-rich-item-renderer');
    const next = document.createElement('div');
    next.innerHTML = yt.richItem('Cats');
    item.replaceChildren(...next.firstElementChild.childNodes);
    filter.scan(HOME);
    expect(labels()).toEqual(['No topic matches']);
    item.replaceChildren();
    filter.scan(HOME);
    expect(labels()).toEqual([]);
  });

  it('labels only allowed channels when no topic is active, and hides nothing', () => {
    document.body.innerHTML = yt.homePage(yt.richItem('One', 'Friend') + yt.richItem('Two'));
    expect(scan(settings({ topics: [], channels: [channel('Friend', 'allow')] }))).toEqual({ videos: 0, shelves: 0 });
    expect(labels()).toEqual(['Channel you always show']);
  });

  it('asks the policy once per video', () => {
    const decide = vi.fn(() => ({ keep: false, reason: 'no-match' }));
    filter = build(() => ({ active: true, decide }));
    document.body.innerHTML = yt.homePage(yt.richItem('One') + yt.richItem('Two'));
    scan(settings());
    expect(decide).toHaveBeenCalledTimes(2);
  });

  it('applies an unknown reason without a label', () => {
    filter = build(() => ({ active: true, decide: () => ({ keep: false, reason: 'ai-says-no' }) }));
    document.body.innerHTML = yt.homePage(yt.richItem('One'));
    expect(scan(settings()).videos).toBe(1);
    expect(document.querySelectorAll(`[${HIDDEN_ATTR}]`)).toHaveLength(1);
    expect(labels()).toEqual([]);
  });

  it('settles: a second scan causes no mutation the page observer would see', () => {
    document.body.innerHTML = yt.homePage(yt.richItem('Learn Rust') + yt.richItem('Cats'));
    scan(settings());
    const observer = new MutationObserver(() => {});
    observer.observe(document.documentElement, { childList: true, subtree: true });
    filter.scan(HOME);
    document.querySelector('[title="Cats"]').setAttribute('title', 'x');
    filter.scan(HOME);
    expect(observer.takeRecords()).toEqual([]);
  });
});
