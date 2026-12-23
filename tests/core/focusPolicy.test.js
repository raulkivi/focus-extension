import { describe, it, expect } from 'vitest';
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
