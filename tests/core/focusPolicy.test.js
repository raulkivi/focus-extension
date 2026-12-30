import { describe, it, expect, vi } from 'vitest';
import { FocusPolicy, createFocusPolicy } from '../../src/core/focusPolicy.js';

const policy = ({ rule = null, hasBlocks = false, matched = false, hasActiveTopics = true } = {}) => new FocusPolicy({
  channelRules: { ruleFor: () => rule, hasBlocks },
  matcher: { match: () => (matched ? { matched, topicId: 'r', keyword: 'rust' } : { matched }), hasActiveTopics },
});

describe('FocusPolicy', () => {
  it.each([
    ['a blocked channel is hidden even when a topic matches', { rule: 'block', matched: true }, { keep: false, reason: 'blocked' }],
    ['an allowed channel stays when no topic matches', { rule: 'allow' }, { keep: true, reason: 'allowed' }],
    ['a topic match stays', { matched: true }, { keep: true, reason: 'topic', topicId: 'r', keyword: 'rust' }],
    ['anything else is hidden', {}, { keep: false, reason: 'no-match' }],
    ['without active topics other videos stay', { hasActiveTopics: false }, { keep: true, reason: 'no-topics' }],
    ['without active topics a blocked channel is hidden', { rule: 'block', hasActiveTopics: false }, { keep: false, reason: 'blocked' }],
  ])('%s', (_name, setup, expected) => {
    expect(policy(setup).decide({})).toEqual(expected);
  });

  it('is active when a topic is active or a channel is blocked', () => {
    expect(policy({ hasActiveTopics: false }).active).toBe(false);
    expect(policy({ hasActiveTopics: true }).active).toBe(true);
    expect(policy({ hasActiveTopics: false, hasBlocks: true }).active).toBe(true);
  });

  it('exposes only decide and active, the interface FeedFilter uses', () => {
    const members = Object.getOwnPropertyNames(FocusPolicy.prototype).filter((name) => name !== 'constructor');
    expect(members.sort()).toEqual(['active', 'decide']);
  });
});

describe('FocusPolicy with a fallback', () => {
  const asking = (setup, topicId = 'c') => {
    const asked = [];
    const { channelRules, matcher } = policy(setup);
    return { asked, p: new FocusPolicy({ channelRules, matcher, fallback: { topicFor: (v) => { asked.push(v); return topicId; } } }) };
  };

  it('keeps a video the fallback assigns to a topic', () => {
    const { p, asked } = asking({});
    expect(p.decide({ title: 'x' })).toEqual({ keep: true, reason: 'ai', topicId: 'c' });
    expect(asked).toEqual([{ title: 'x' }]);
  });

  it('does not ask about something without a title', () => {
    const { asked, p } = asking({});
    expect(p.decide({ title: '' })).toEqual({ keep: false, reason: 'no-match' });
    expect(asked).toEqual([]);
  });

  it('hides a video without an answer', () => {
    expect(asking({}, null).p.decide({})).toEqual({ keep: false, reason: 'no-match' });
  });

  it.each([['blocked', { rule: 'block' }], ['allowed', { rule: 'allow' }], ['topic', { matched: true }], ['no-topics', { hasActiveTopics: false }]])(
    'never consults it for %s', (reason, setup) => {
      const { p, asked } = asking(setup);
      expect(p.decide({}).reason).toBe(reason);
      expect(asked).toEqual([]);
    });
});

describe('createFocusPolicy', () => {
  it('builds the rules from settings', () => {
    const p = createFocusPolicy({
      topics: [{ id: 'r', name: 'Rust', keywords: [], enabled: true }],
      channels: [{ id: 'a', name: 'Rusty', handle: null, rule: 'block' }],
    });
    expect(p.decide({ title: 'Rust', channel: 'Rusty' })).toEqual({ keep: false, reason: 'blocked' });
    expect(p.decide({ title: 'Rust', channel: 'Jon' }).keep).toBe(true);
  });
});

describe('FocusPolicy with AI labels', () => {
  const rust = { id: 'r', name: 'Rust', keywords: [], enabled: true, humanOnly: true };
  const settings = (topics = [rust], channels = []) => ({ topics, channels });
  const labelsGiving = (answer) => ({ isLabelled: vi.fn(() => answer) });
  const video = { title: 'Rust tips', channel: 'Jon', videoId: 'abc' };

  it('hides a labelled video of a human-only topic', () => {
    const labels = labelsGiving(true);
    const p = createFocusPolicy(settings(), undefined, labels);
    expect(p.decide(video)).toEqual({ keep: false, reason: 'ai-made', topicId: 'r' });
    expect(labels.isLabelled).toHaveBeenCalledTimes(1);
    expect(labels.isLabelled.mock.calls[0][0]).toBe(video);
  });

  it.each([false, null])('keeps the video when the label answer is %s', (answer) => {
    const labels = labelsGiving(answer);
    expect(createFocusPolicy(settings(), undefined, labels).decide(video))
      .toEqual({ keep: true, reason: 'topic', topicId: 'r', keyword: 'rust' });
    expect(labels.isLabelled).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a topic that is not human-only', settings([{ ...rust, humanOnly: false }]), 'topic'],
    ['a blocked channel', settings([rust], [{ id: 'a', name: 'Jon', handle: null, rule: 'block' }]), 'blocked'],
    ['an allowed channel', settings([rust], [{ id: 'a', name: 'Jon', handle: null, rule: 'allow' }]), 'allowed'],
    ['no active topic', settings([{ ...rust, enabled: false }]), 'no-topics'],
    ['no match', settings([{ ...rust, name: 'Chess' }]), 'no-match'],
  ])('asks no label for %s', (_name, value, reason) => {
    const labels = labelsGiving(true);
    expect(createFocusPolicy(value, undefined, labels).decide(video).reason).toBe(reason);
    expect(labels.isLabelled).not.toHaveBeenCalled();
  });

  it.each([
    [true, { keep: false, reason: 'ai-made', topicId: 'r' }],
    [false, { keep: true, reason: 'ai', topicId: 'r' }],
    [null, { keep: true, reason: 'ai', topicId: 'r' }],
  ])('checks a video the fallback assigns to a human-only topic, label %s', (answer, expected) => {
    const labels = labelsGiving(answer);
    const p = createFocusPolicy(settings(), { topicFor: () => 'r' }, labels);
    const other = { title: 'Ferris', videoId: 'abc' };
    expect(p.decide(other)).toEqual(expected);
    expect(labels.isLabelled).toHaveBeenCalledTimes(1);
    expect(labels.isLabelled.mock.calls[0][0]).toBe(other);
  });

  it('judges by the first matching topic only', () => {
    const tips = { id: 't', name: 'Tips', keywords: [], enabled: true, humanOnly: false };
    expect(createFocusPolicy(settings([rust, tips]), undefined, labelsGiving(true)).decide(video))
      .toEqual({ keep: false, reason: 'ai-made', topicId: 'r' });
  });

  it('keeps a human-only topic as before without labels', () => {
    expect(createFocusPolicy(settings()).decide(video)).toEqual({ keep: true, reason: 'topic', topicId: 'r', keyword: 'rust' });
  });
});
