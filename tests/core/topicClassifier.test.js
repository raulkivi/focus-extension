import { describe, it, expect } from 'vitest';
import { IDLE_MS, TIMEOUT_MS, TopicClassifier } from '../../src/core/topicClassifier.js';
import { fakeLanguageModel, fakeTimers, settle } from '../fixtures/languageModel.js';

const topics = [{ name: 'Rust', keywords: ['tokio'] }, { name: 'Chess', keywords: [] }];
const ask = (title, over = {}) => ({ topics, video: { title, channel: 'Someone' }, ...over });
const never = () => new Promise(() => {});

function setup(options) {
  const fake = fakeLanguageModel(options);
  const timers = fakeTimers();
  const classifier = new TopicClassifier({ getModel: () => fake.api, ...timers });
  return { fake, timers, classify: (request, signal) => classifier.classify(request, signal) };
}

describe('TopicClassifier', () => {
  it('returns the topic index or null, with a constrained prompt', async () => {
    const { fake, classify } = setup({ answer: (text) => `{"topic":${text.includes('ownership') ? 0 : -1}}` });
    expect(await classify(ask('ownership explained'))).toBe(0);
    expect(await classify(ask('Cat fails'))).toBe(null);
    expect(fake.calls('prompt')[0][3].responseConstraint.properties.topic.enum).toEqual([-1, 0, 1]);
  });

  it('asks each title in its own clone, so one title cannot influence the next', async () => {
    const { fake, classify } = setup();
    await classify(ask('a'));
    await classify(ask('b'));
    expect(fake.calls('create')).toHaveLength(1);
    expect(fake.calls('prompt').map(([, kind]) => kind)).toEqual(['clone', 'clone']);
    expect(fake.open).toBe(1); // only the base session
  });

  // In a service worker, create() would start the download without any user click.
  it.each(['unavailable', 'downloadable', 'downloading'])('never creates a session while the model is %s', async (availability) => {
    const { fake, classify } = setup({ availability });
    await expect(classify(ask('a'))).rejects.toMatchObject({ unavailable: true });
    expect(fake.calls('create')).toEqual([]);
  });

  it('is unavailable without the API', async () => {
    const classifier = new TopicClassifier({ getModel: () => undefined, ...fakeTimers() });
    await expect(classifier.classify(ask('a'))).rejects.toMatchObject({ unavailable: true });
  });

  it('starts a new base session when the topics change', async () => {
    const { fake, classify } = setup();
    await classify(ask('a'));
    await classify(ask('a', { topics: [topics[1]] }));
    expect(fake.calls('create')).toHaveLength(2);
    expect(fake.open).toBe(1);
  });

  it('runs one prompt at a time', async () => {
    const release = [];
    const { fake, classify } = setup({ answer: () => new Promise((r) => release.push(() => r('{"topic":0}'))) });
    const both = Promise.all([classify(ask('a')), classify(ask('b'))]);
    await settle();
    expect(fake.calls('prompt')).toHaveLength(1);
    release[0]();
    await settle();
    expect(fake.calls('prompt')).toHaveLength(2);
    release[1]();
    expect(await both).toEqual([0, 0]);
  });

  it.each([['an error', () => { throw new Error('crashed'); }], ['malformed output', () => 'Rust!'], ['an unknown topic', () => '{"topic":7}']])(
    'rejects on %s, drops the sessions and recovers', async (_name, bad) => {
      let answer = bad;
      const { fake, classify } = setup({ answer: () => answer() });
      const error = await classify(ask('a')).catch((e) => e);
      expect(error).toBeInstanceOf(Error);
      expect(error.unavailable).toBeUndefined();
      expect(fake.open).toBe(0);
      answer = () => '{"topic":1}';
      expect(await classify(ask('b'))).toBe(1);
    });

  it('times out, aborts the prompt and goes on with the next video', async () => {
    let hang = true;
    const { fake, timers, classify } = setup({ answer: () => (hang ? never() : '{"topic":0}') });
    const first = classify(ask('a')).catch((e) => e);
    await settle();
    timers.fire(TIMEOUT_MS);
    expect((await first).message).toBe('Timed out');
    expect(fake.calls('prompt')[0][3].signal.aborted).toBe(true);
    expect(fake.open).toBe(0);
    hang = false;
    expect(await classify(ask('b'))).toBe(0);
  });

  it('destroys a session that arrives after the timeout', async () => {
    let arrive;
    const { fake, timers, classify } = setup({ create: () => new Promise((r) => { arrive = r; }) });
    const first = classify(ask('a')).catch((e) => e);
    await settle();
    timers.fire(TIMEOUT_MS);
    await first;
    arrive();
    await settle();
    expect(fake.open).toBe(0);
  });

  it('stops when the caller aborts, and skips a request aborted while waiting', async () => {
    const { fake, classify } = setup({ answer: never });
    const [a, b] = [new AbortController(), new AbortController()];
    const first = classify(ask('a'), a.signal).catch((e) => e.message);
    const second = classify(ask('b'), b.signal).catch((e) => e.message);
    await settle();
    b.abort();
    a.abort();
    expect(await Promise.all([first, second])).toEqual(['Cancelled', 'Cancelled']);
    expect(fake.calls('prompt')).toHaveLength(1);
    expect(fake.open).toBe(0);
  });

  it('destroys the base session once idle', async () => {
    const { fake, timers, classify } = setup();
    await classify(ask('a'));
    await settle();
    expect(timers.delays()).toEqual([IDLE_MS]);
    timers.fire(IDLE_MS);
    expect(fake.open).toBe(0);
  });

  it.each([
    null, {}, { topics: [], video: { title: 'a', channel: '' } }, { topics: 'x', video: { title: 'a', channel: '' } },
    { topics: [{ name: 1, keywords: [] }], video: { title: 'a', channel: '' } }, { topics, video: { title: 5, channel: '' } }, { topics },
  ])('rejects an invalid request %j before touching the model', async (request) => {
    const { fake, classify } = setup();
    await expect(classify(request)).rejects.toThrow('Invalid request');
    expect(fake.log).toEqual([]);
  });
});
