import { describe, it, expect } from 'vitest';
import { createTopic, parseKeywords, sanitizeTopics } from '../../src/core/topics.js';

describe('parseKeywords', () => {
  it('splits on commas and newlines, trims, drops empties and duplicates', () => {
    expect(parseKeywords('rust, cargo,\n  Rust ,, tokio\n')).toEqual(['rust', 'cargo', 'tokio']);
  });
});

describe('createTopic', () => {
  it('builds an enabled topic with an id and normalized keywords', () => {
    const t = createTopic({ name: ' Rust ', keywords: 'cargo, Tokio' }, () => 'id-1');
    expect(t).toEqual({ id: 'id-1', name: 'Rust', keywords: ['cargo', 'tokio'], enabled: true });
  });

  it('accepts keywords as an array', () => {
    const t = createTopic({ name: 'Go', keywords: ['golang', 'GOROUTINE'] }, () => 'x');
    expect(t.keywords).toEqual(['golang', 'goroutine']);
  });

  it('rejects a topic without a name', () => {
    expect(() => createTopic({ name: '  ' })).toThrow(/name/i);
  });
});

describe('sanitizeTopics', () => {
  it('drops malformed entries and fills defaults', () => {
    const result = sanitizeTopics([
      { id: 'a', name: 'Chess', keywords: ['openings'] },
      { id: 'b', name: '' },
      null,
      'junk',
      { id: 'c', name: 'Piano', keywords: 'not-an-array', enabled: false },
    ]);
    expect(result).toEqual([
      { id: 'a', name: 'Chess', keywords: ['openings'], enabled: true },
      { id: 'c', name: 'Piano', keywords: [], enabled: false },
    ]);
  });

  it('returns [] for non-arrays', () => {
    expect(sanitizeTopics(undefined)).toEqual([]);
  });
});
