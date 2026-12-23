import { describe, it, expect } from 'vitest';
import { KeywordMatcher } from '../../src/core/matcher.js';

const topics = [
  { id: 'r', name: 'Rust', keywords: ['cargo', 'tokio'], enabled: true },
  { id: 'm', name: 'Machine Learning', keywords: ['neural network*', 'pytorch'], enabled: true },
  { id: 'c', name: 'Cooking', keywords: ['recipe'], enabled: false },
];

describe('KeywordMatcher', () => {
  const matcher = new KeywordMatcher(topics);

  it('matches on the topic name itself', () => {
    const r = matcher.match({ title: 'Why I love Rust in 2026' });
    expect(r).toEqual({ matched: true, topicId: 'r', keyword: 'rust' });
  });

  it('matches on keywords in the title', () => {
    expect(matcher.match({ title: 'Async with Tokio' }).topicId).toBe('r');
  });

  it('matches on channel and description too', () => {
    expect(matcher.match({ title: 'Episode 12', channel: 'PyTorch' }).topicId).toBe('m');
    expect(matcher.match({ title: 'Episode 12', description: 'we train neural networks' }).topicId).toBe('m');
  });

  it('ignores disabled topics', () => {
    expect(matcher.match({ title: 'Best pasta recipe' }).matched).toBe(false);
  });

  it('does not match unrelated videos', () => {
    expect(matcher.match({ title: 'Top 10 celebrity fails' })).toEqual({ matched: false });
  });

  it('reports whether it has any active topics', () => {
    expect(matcher.hasActiveTopics).toBe(true);
    expect(new KeywordMatcher([{ ...topics[2] }]).hasActiveTopics).toBe(false);
    expect(new KeywordMatcher([]).hasActiveTopics).toBe(false);
  });
});
