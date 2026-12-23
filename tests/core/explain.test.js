import { describe, it, expect } from 'vitest';
import { explainVideo } from '../../src/core/explain.js';

const rust = { id: 'r', name: 'Rust', keywords: ['tokio', 'cargo'], enabled: true };
const chess = { id: 'c', name: 'Chess', keywords: ['endgame'], enabled: true };

const explainTitle = (topics, title) => explainVideo({ topics, channels: [] }, { title });

describe('explainVideo', () => {
  it('names the topic and the first matching keyword, name first', () => {
    expect(explainTitle([rust], 'Async Rust with Tokio')).toEqual({ keep: true, reason: 'topic', topicName: 'Rust', keyword: 'rust', humanOnly: false });
  });

  it('reports a keyword match', () => {
    expect(explainTitle([rust, chess], 'Endgame tricks')).toEqual({ keep: true, reason: 'topic', topicName: 'Chess', keyword: 'endgame', humanOnly: false });
  });

  it('says when the matched topic is human-only', () => {
    expect(explainTitle([rust, { ...chess, humanOnly: true }], 'Endgame tricks')).toMatchObject({ reason: 'topic', humanOnly: true });
  });

  it('says nothing about human-only without a topic match', () => {
    const human = { ...rust, humanOnly: true };
    const channels = [{ id: 'a', name: 'Jon', handle: null, rule: 'allow' }];
    expect(explainTitle([human], 'Cats')).not.toHaveProperty('humanOnly');
    expect(explainVideo({ topics: [human], channels }, { title: 'Rust', channel: 'Jon' })).not.toHaveProperty('humanOnly');
  });

  it('reports a miss', () => {
    expect(explainTitle([rust, chess], 'Top 10 cat fails')).toEqual({ keep: false, reason: 'no-match' });
  });

  it('never matches a disabled topic', () => {
    expect(explainTitle([{ ...rust, enabled: false }, chess], 'Rust tips')).toEqual({ keep: false, reason: 'no-match' });
  });

  it.each(['', '   ', '!!!', null, undefined])('returns null for an empty title %s', (title) => {
    expect(explainTitle([rust], title)).toBe(null);
  });

  it('strips the wildcard from prefix keywords', () => {
    const t = { id: 'l', name: 'Lessons', keywords: ['tutorial*'], enabled: true };
    expect(explainTitle([t], 'Tutorials for beginners')).toEqual({ keep: true, reason: 'topic', topicName: 'Lessons', keyword: 'tutorial', humanOnly: false });
  });

  it('keeps everything when no topic is active, as the feed does', () => {
    expect(explainTitle([{ ...rust, enabled: false }], 'Cats')).toEqual({ keep: true, reason: 'no-topics' });
  });

  it('applies channel rules before topics', () => {
    const channels = [{ id: 'a', name: 'Jon', handle: null, rule: 'allow' }, { id: 'b', name: 'Bait', handle: null, rule: 'block' }];
    const explain = (title, channel) => explainVideo({ topics: [rust], channels }, { title, channel });
    expect(explain('Cats', 'jon')).toEqual({ keep: true, reason: 'allowed' });
    expect(explain('Rust', 'Bait')).toEqual({ keep: false, reason: 'blocked' });
  });

  it('matches topics against the channel name too', () => {
    expect(explainVideo({ topics: [rust], channels: [] }, { title: 'Ep 1', channel: 'Tokio Talks' })).toMatchObject({ keep: true, keyword: 'tokio' });
  });
});
