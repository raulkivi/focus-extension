import { describe, it, expect } from 'vitest';
import { AiFallback } from '../../src/core/aiFallback.js';
import { DEFAULT_SETTINGS } from '../../src/core/settings.js';
import { settle } from '../fixtures/languageModel.js';

const rust = { id: 'r', name: 'Rust', keywords: ['tokio'], enabled: true };
const chess = { id: 'c', name: 'Chess', keywords: [], enabled: true };
const on = (over = {}) => ({ ...DEFAULT_SETTINGS, aiFallback: true, topics: [rust, chess], ...over });
const video = (title) => ({ title, channel: 'Someone' });

/** `asked` holds the requests; answer them with resolve/reject. */
function setup(limits) {
  const asked = [];
  let answers = 0;
  const ai = new AiFallback({
    classify: (request, signal) => new Promise((resolve, reject) => asked.push({ request, signal, resolve, reject })),
    onAnswer: () => { answers += 1; },
    ...limits,
  });
  const reply = async (i, method, value) => { asked[i][method](value); await settle(); };
  return { ai, asked, answers: () => answers, reply, titles: () => asked.map((a) => a.request.video.title) };
}

describe('AiFallback', () => {
  it('has no answer at first, then knows the topic and reports it', async () => {
    const { ai, asked, answers, reply } = setup();
    ai.configure(on());
    expect(ai.topicFor(video('Ownership'))).toBe(null);
    expect(asked[0].request).toEqual({
      topics: [{ name: 'Rust', keywords: ['tokio'] }, { name: 'Chess', keywords: [] }], video: video('Ownership'),
    });
    await reply(0, 'resolve', 1);
    expect(answers()).toBe(1);
    expect(ai.topicFor(video('Ownership'))).toBe('c');
  });

  it('asks each video once, whether it hits, misses or fails', async () => {
    const { ai, asked, reply } = setup();
    ai.configure(on());
    const scan = () => ['hit', 'miss', 'fail'].map((t) => ai.topicFor(video(t)));
    scan(); scan();
    await reply(0, 'resolve', 0); scan();
    await reply(1, 'resolve', null); scan();
    await reply(2, 'reject', new Error('x'));
    expect(scan()).toEqual(['r', null, null]);
    expect(asked).toHaveLength(3);
  });

  it('asks one at a time, in order', async () => {
    const { ai, titles, reply } = setup();
    ai.configure(on());
    ai.topicFor(video('a')); ai.topicFor(video('b'));
    expect(titles()).toEqual(['a']);
    await reply(0, 'resolve', null);
    expect(titles()).toEqual(['a', 'b']);
  });

  it.each([
    ['before it is configured', null], ['by default', DEFAULT_SETTINGS], ['when switched off', on({ aiFallback: false })],
    ['while focus is off or paused', on({ enabled: false })], ['without active topics', on({ topics: [{ ...rust, enabled: false }] })],
  ])('never asks %s', (_name, settings) => {
    const { ai, asked } = setup();
    if (settings) ai.configure(settings);
    expect(ai.topicFor(video('a'))).toBe(null);
    expect(asked).toEqual([]);
  });

  it('cancels work on a pause, keeps its answers and continues afterwards', async () => {
    const { ai, asked, answers, reply, titles } = setup();
    ai.configure(on());
    ai.topicFor(video('a')); ai.topicFor(video('b')); ai.topicFor(video('c'));
    await reply(0, 'resolve', 0);
    ai.configure(on({ enabled: false }));
    expect(asked[1].signal.aborted).toBe(true);
    await reply(1, 'resolve', 0);
    expect(answers()).toBe(1);
    expect(asked).toHaveLength(2);
    ai.configure(on());
    expect(ai.topicFor(video('a'))).toBe('r');
    ai.topicFor(video('b'));
    expect(titles()).toEqual(['a', 'b', 'b']);
  });

  it('drops answers when the topics change, including one still on its way', async () => {
    const { ai, asked, reply } = setup();
    ai.configure(on());
    ai.topicFor(video('a')); ai.topicFor(video('b'));
    await reply(0, 'resolve', 0);
    ai.configure(on({ topics: [chess] }));
    expect(asked[1].signal.aborted).toBe(true);
    await reply(1, 'resolve', 0);
    expect(ai.topicFor(video('a'))).toBe(null);
    expect(ai.topicFor(video('b'))).toBe(null);
  });

  it('keeps answers and running work when unrelated settings change', async () => {
    const { ai, asked, reply } = setup();
    ai.configure(on());
    ai.topicFor(video('a'));
    ai.configure(on({ dimHidden: true }));
    expect(asked[0].signal.aborted).toBe(false);
    await reply(0, 'resolve', 0);
    expect(ai.topicFor(video('a'))).toBe('r');
  });

  it('stops for good when the model is unavailable, until switched off and on', async () => {
    const { ai, asked, reply } = setup();
    ai.configure(on());
    ai.topicFor(video('a')); ai.topicFor(video('b'));
    await reply(0, 'reject', Object.assign(new Error('x'), { unavailable: true }));
    ai.topicFor(video('c'));
    ai.configure(on());
    ai.topicFor(video('d'));
    expect(asked).toHaveLength(1);
    ai.configure(on({ aiFallback: false }));
    ai.configure(on());
    ai.topicFor(video('d'));
    expect(asked).toHaveLength(2);
  });

  it('stops after repeated failures in a row', async () => {
    const { ai, asked, reply } = setup({ maxFailures: 2 });
    ai.configure(on());
    for (const t of ['a', 'b', 'c', 'd', 'e']) ai.topicFor(video(t));
    await reply(0, 'reject', new Error('x'));
    await reply(1, 'resolve', null); // a success resets the count
    await reply(2, 'reject', new Error('x'));
    await reply(3, 'reject', new Error('x'));
    expect(asked).toHaveLength(4);
    ai.topicFor(video('f'));
    expect(asked).toHaveLength(4);
  });

  it('bounds the queue; a later scan picks up what did not fit', async () => {
    const { ai, titles, reply } = setup({ maxQueued: 1 });
    ai.configure(on());
    const scan = () => ['a', 'b', 'c'].forEach((t) => ai.topicFor(video(t)));
    scan();
    await reply(0, 'resolve', null);
    await reply(1, 'resolve', null);
    expect(titles()).toEqual(['a', 'b']);
    scan();
    expect(titles()).toEqual(['a', 'b', 'c']);
  });

  it('bounds the answers by asking no more, so a long page never asks twice', async () => {
    const { ai, titles, reply } = setup({ maxAnswers: 2 });
    ai.configure(on());
    const scan = () => ['a', 'b', 'c'].forEach((t) => ai.topicFor(video(t)));
    scan();
    await reply(0, 'resolve', 0); scan();
    await reply(1, 'resolve', null); scan();
    expect(titles()).toEqual(['a', 'b']);
    expect(ai.topicFor(video('a'))).toBe('r');
  });

  it('forgets waiting videos after a navigation', async () => {
    const { ai, titles, reply } = setup();
    ai.configure(on());
    ai.topicFor(video('a')); ai.topicFor(video('old'));
    ai.dropWaiting();
    ai.topicFor(video('new'));
    await reply(0, 'resolve', null);
    expect(titles()).toEqual(['a', 'new']);
  });
});
