import { describe, it, expect } from 'vitest';
import { AiLabels, TIMEOUT_MS } from '../../src/core/aiLabels.js';
import { DEFAULT_SETTINGS } from '../../src/core/settings.js';
import { settle } from '../fixtures/languageModel.js';

const topic = { id: 't', name: 'Rust', keywords: ['tokio'], enabled: true, humanOnly: true };
const on = (over = {}) => ({ ...DEFAULT_SETTINGS, enabled: true, topics: [topic], ...over });
const off = () => on({ topics: [{ ...topic, humanOnly: false }] });
const video = (videoId) => ({ videoId, title: 'Title', channel: 'Someone' });

function fakeCache(entries = []) {
  const stored = new Map(entries);
  const writes = [];
  return {
    writes,
    get: (id) => stored.get(id),
    set: (id, labelled) => { writes.push([id, labelled]); stored.set(id, labelled); },
  };
}

/** `asked` holds the requests; answer them with resolve/reject. */
function setup(options, { cache = fakeCache(), settings = on() } = {}) {
  const asked = [];
  const timers = new Map(); // handle → { fn, ms }
  let handles = 0;
  let answers = 0;
  const labels = new AiLabels({
    fetchLabel: (videoId, signal) => new Promise((resolve, reject) => asked.push({ videoId, signal, resolve, reject })),
    cache,
    onAnswer: () => { answers += 1; },
    setTimer: (fn, ms) => { handles += 1; timers.set(handles, { fn, ms }); return handles; },
    clearTimer: (handle) => timers.delete(handle),
    ...options,
  });
  if (settings) labels.configure(settings);
  const reply = async (i, method, value) => { asked[i][method](value); await settle(); };
  return {
    labels, cache, asked, reply, timers,
    /** Lets the oldest running timer fire. */
    timeOut: async () => { const [[handle, { fn }]] = timers; timers.delete(handle); fn(); await settle(); },
    answers: () => answers,
    ids: () => asked.map((a) => a.videoId),
    scan: (...ids) => ids.map((id) => labels.isLabelled(video(id))),
    fail: (i, error = new Error('x')) => reply(i, 'reject', error),
  };
}

describe('AiLabels', () => {
  it.each([
    ['before it is configured', null],
    ['without a human-only topic', off()],
    ['when focus is switched off', on({ enabled: false })],
    ['when the human-only topic is disabled', on({ topics: [{ ...topic, enabled: false }] })],
  ])('never asks %s', (_name, settings) => {
    const { asked, scan } = setup({}, { settings });
    expect(scan('a')).toEqual([null]);
    expect(asked).toEqual([]);
  });

  it('gives no cached answer while inactive', () => {
    const { scan } = setup({}, { cache: fakeCache([['a', true]]), settings: off() });
    expect(scan('a')).toEqual([null]);
  });

  it('answers null for an unknown video and asks once', () => {
    const { ids, scan } = setup();
    expect(scan('a')).toEqual([null]);
    expect(ids()).toEqual(['a']);
  });

  it('does not ask again while a video is running or waiting', () => {
    const { ids, scan } = setup({ concurrency: 1 });
    scan('a', 'b');
    expect(scan('a', 'b')).toEqual([null, null]);
    expect(ids()).toEqual(['a']);
  });

  it('caches a label and asks for a rescan', async () => {
    const { cache, answers, scan, reply } = setup();
    scan('a');
    await reply(0, 'resolve', true);
    expect(cache.writes).toEqual([['a', true]]);
    expect(answers()).toBe(1);
    expect(scan('a')).toEqual([true]);
  });

  it('caches a missing label without a rescan', async () => {
    const { cache, answers, scan, reply } = setup();
    scan('a');
    await reply(0, 'resolve', false);
    expect(cache.writes).toEqual([['a', false]]);
    expect(answers()).toBe(0);
    expect(scan('a')).toEqual([false]);
  });

  it.each([true, false])('answers a cached %s without a request', (labelled) => {
    const { asked, scan } = setup({}, { cache: fakeCache([['a', labelled]]) });
    expect(scan('a')).toEqual([labelled]);
    expect(asked).toEqual([]);
  });

  it('works without a cache', async () => {
    const { ids, scan, reply, answers } = setup({ cache: undefined });
    scan('a');
    await reply(0, 'resolve', true);
    expect(answers()).toBe(1);
    scan('a');
    expect(ids()).toEqual(['a', 'a']);
  });

  it.each([
    ['missing', undefined], ['null', null], ['empty', ''], ['not a string', 7],
  ])('ignores a video id that is %s', (_name, videoId) => {
    const { asked, scan } = setup();
    expect(scan(videoId)).toEqual([null]);
    expect(asked).toEqual([]);
  });

  it('runs at most `concurrency` requests, oldest first', async () => {
    const { ids, scan, reply } = setup({ concurrency: 2 });
    scan('a', 'b', 'c', 'd', 'e');
    expect(ids()).toEqual(['a', 'b']);
    await reply(1, 'resolve', false);
    expect(ids()).toEqual(['a', 'b', 'c']);
    await reply(0, 'resolve', false);
    await reply(2, 'resolve', false);
    expect(ids()).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('bounds the queue; a later call picks up what did not fit', async () => {
    const { ids, scan, reply } = setup({ concurrency: 1, maxQueued: 1 });
    scan('a', 'b', 'c');
    await reply(0, 'resolve', false);
    await reply(1, 'resolve', false);
    expect(ids()).toEqual(['a', 'b']);
    scan('c');
    expect(ids()).toEqual(['a', 'b', 'c']);
  });

  it('counts a failed request as not labelled and does not retry it', async () => {
    const { cache, asked, answers, scan, fail } = setup();
    scan('a');
    await fail(0);
    expect(scan('a')).toEqual([false]);
    expect(cache.writes).toEqual([]);
    expect(answers()).toBe(0);
    expect(asked).toHaveLength(1);
  });

  it('keeps failed ids when switched off and on', async () => {
    const { labels, asked, scan, fail } = setup();
    scan('a');
    await fail(0);
    labels.configure(off());
    labels.configure(on());
    expect(scan('a')).toEqual([false]);
    expect(asked).toHaveLength(1);
  });

  it('remembers no more than `maxRemembered` failures', async () => {
    const { scan, fail } = setup({ maxRemembered: 1 });
    scan('a', 'b');
    await fail(0);
    await fail(1);
    expect(scan('a', 'b')).toEqual([false, null]);
  });

  it('stops after failures in a row and clears the queue', async () => {
    const { ids, scan, fail } = setup({ concurrency: 1, maxFailures: 2 });
    scan('a', 'b', 'c');
    await fail(0);
    await fail(1);
    scan('c', 'd');
    expect(ids()).toEqual(['a', 'b']);
  });

  it('resets the failure count after a success', async () => {
    const { ids, scan, reply, fail } = setup({ concurrency: 1, maxFailures: 2 });
    scan('a', 'b', 'c', 'd');
    await fail(0);
    await reply(1, 'resolve', false);
    await fail(2);
    expect(ids()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('stops at once when requests are refused', async () => {
    const { ids, scan, fail } = setup({ concurrency: 1 });
    scan('a', 'b');
    await fail(0, Object.assign(new Error('x'), { unavailable: true }));
    scan('b', 'c');
    expect(ids()).toEqual(['a']);
  });

  it('keeps the answer of a request still running at a stop', async () => {
    const { ids, answers, scan, reply, fail } = setup({ concurrency: 2 });
    scan('a', 'b');
    await fail(0, Object.assign(new Error('x'), { unavailable: true }));
    await reply(1, 'resolve', true);
    scan('c');
    expect(answers()).toBe(1);
    expect(ids()).toEqual(['a', 'b']);
  });

  it('asks again after a stop once switched off and on', async () => {
    const { labels, ids, scan, fail } = setup({ maxFailures: 2 });
    scan('a');
    await fail(0, Object.assign(new Error('x'), { unavailable: true }));
    labels.configure(on());
    scan('b');
    expect(ids()).toEqual(['a']);
    labels.configure(off());
    labels.configure(on());
    scan('b', 'c');
    await fail(1); // one failure only, so the old count was reset
    scan('d');
    expect(ids()).toEqual(['a', 'b', 'c', 'd']);
  });

  it.each([
    ['resolve', true], ['reject', Object.assign(new Error('x'), { unavailable: true })],
  ])('aborts running requests when switched off and ignores a late %s', async (method, value) => {
    const { labels, cache, asked, answers, ids, scan, reply } = setup({ concurrency: 2 });
    scan('a', 'b', 'c');
    labels.configure(off());
    expect(asked.map((a) => a.signal.aborted)).toEqual([true, true]);
    labels.configure(on());
    scan('a');
    await reply(0, method, value);
    expect(cache.writes).toEqual([]);
    expect(answers()).toBe(0);
    expect(scan('a', 'd')).toEqual([null, null]);
    expect(ids()).toEqual(['a', 'b', 'a', 'd']);
  });

  it('keeps running requests when configured again while active', () => {
    const { labels, asked, scan } = setup();
    scan('a');
    labels.configure(on({ dimHidden: true }));
    expect(asked[0].signal.aborted).toBe(false);
  });

  it('forgets waiting videos but finishes running ones', async () => {
    const { labels, cache, asked, ids, scan, reply } = setup({ concurrency: 1 });
    scan('a', 'old');
    labels.dropWaiting();
    scan('new');
    expect(asked[0].signal.aborted).toBe(false);
    await reply(0, 'resolve', true);
    expect(cache.writes).toEqual([['a', true]]);
    expect(ids()).toEqual(['a', 'new']);
  });

  describe.each([
    ['concurrency', 1, 8],
    ['maxQueued', 1, 1000],
    ['maxFailures', 1, 100],
    ['maxRemembered', 1, 100000],
  ])('%s', (name, min, max) => {
    it.each([min - 1, max + 1, 1e20, 1.5, '2', NaN, null])('rejects %s', (value) => {
      expect(() => setup({ [name]: value })).toThrow(RangeError);
    });

    it.each([min, max])('accepts %s', (value) => {
      expect(() => setup({ [name]: value })).not.toThrow();
    });
  });
  describe('videos refused by a full queue', () => {
    it('asks for a rescan as soon as the queue has room, so they get their turn on a page that has stopped changing', async () => {
      const { scan, reply, answers, ids } = setup({ concurrency: 1, maxQueued: 1 });
      scan('a', 'b', 'c'); // a runs, b waits, c is refused
      await reply(0, 'resolve', false);
      expect(answers()).toBe(1); // b runs now, so the queue has room for c
      scan('a', 'b', 'c');
      await reply(1, 'resolve', false);
      expect(ids()).toEqual(['a', 'b', 'c']);
      await reply(2, 'resolve', false);
      expect(answers()).toBe(1); // nothing was refused since
    });

    it('does not ask for a rescan when the refused videos were dropped by a navigation', async () => {
      const { labels, scan, reply, answers } = setup({ concurrency: 1, maxQueued: 1 });
      scan('a', 'b', 'c');
      labels.dropWaiting();
      await reply(0, 'resolve', false);
      expect(answers()).toBe(0);
    });
  });

  // Without a limit, two requests that never end would block every later check in the tab.
  describe('a request that never ends', () => {
    it('is stopped after the time limit and makes room for the next', async () => {
      const { asked, ids, scan, timers, timeOut } = setup({ concurrency: 1 });
      scan('a', 'b');
      expect([...timers.values()].map((timer) => timer.ms)).toEqual([TIMEOUT_MS]);
      await timeOut();
      expect(asked[0].signal.aborted).toBe(true);
      expect(ids()).toEqual(['a', 'b']);
    });

    it('counts as a failure: not labelled, not stored, not asked again', async () => {
      const { cache, ids, scan, timeOut } = setup();
      scan('a');
      await timeOut();
      expect(scan('a')).toEqual([false]);
      expect(cache.writes).toEqual([]);
      expect(ids()).toEqual(['a']);
    });

    it('stops all asking after too many in a row', async () => {
      const { ids, scan, timeOut } = setup({ concurrency: 1, maxFailures: 2 });
      scan('a', 'b', 'c');
      await timeOut();
      await timeOut();
      expect(ids()).toEqual(['a', 'b']);
    });

    it('is ignored when it answers after all', async () => {
      const { cache, answers, scan, timeOut, reply } = setup();
      scan('a');
      await timeOut();
      await reply(0, 'resolve', true);
      expect(cache.writes).toEqual([]);
      expect(answers()).toBe(0);
    });
  });

  it.each([['resolve', true], ['reject', new Error('x')]])('leaves no timer behind after a %s', async (method, value) => {
    const { scan, reply, timers } = setup();
    scan('a');
    await reply(0, method, value);
    expect(timers.size).toBe(0);
  });

  it('leaves no timer behind when switched off', async () => {
    const { labels, scan, timers } = setup();
    scan('a', 'b');
    labels.configure(off());
    await settle();
    expect(timers.size).toBe(0);
  });
});
