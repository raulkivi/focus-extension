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
    expect(t).toEqual({ id: 'id-1', name: 'Rust', keywords: ['cargo', 'tokio'], enabled: true, humanOnly: false });
  });

  it('defaults humanOnly to false', () => {
    expect(createTopic({ name: 'Go' }, () => 'x').humanOnly).toBe(false);
  });

  it('is humanOnly true only for the boolean true', () => {
    const nonTrue = ['true', 1, 'yes', {}, [], null, undefined, 0, ''];
    for (const value of nonTrue) {
      expect(createTopic({ name: 'Go', humanOnly: value }, () => 'x').humanOnly).toBe(false);
    }
    expect(createTopic({ name: 'Go', humanOnly: true }, () => 'x').humanOnly).toBe(true);
  });

  it('returns fields in the documented order', () => {
    const t = createTopic({ name: 'Go', humanOnly: true }, () => 'x');
    expect(Object.keys(t)).toEqual(['id', 'name', 'keywords', 'enabled', 'humanOnly']);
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
      { id: 'a', name: 'Chess', keywords: ['openings'], enabled: true, humanOnly: false },
      { id: 'c', name: 'Piano', keywords: [], enabled: false, humanOnly: false },
    ]);
  });

  it('keeps humanOnly true only for the boolean true', () => {
    const result = sanitizeTopics([
      { id: 'a', name: 'A', humanOnly: true },
      { id: 'b', name: 'B', humanOnly: 'true' },
      { id: 'c', name: 'C', humanOnly: 1 },
      { id: 'd', name: 'D', humanOnly: 'yes' },
      { id: 'e', name: 'E' },
    ]);
    expect(result.map((t) => t.humanOnly)).toEqual([true, false, false, false, false]);
  });

  it('returns fields in the documented order', () => {
    const [t] = sanitizeTopics([{ id: 'a', name: 'A', humanOnly: true }]);
    expect(Object.keys(t)).toEqual(['id', 'name', 'keywords', 'enabled', 'humanOnly']);
  });

  it('drops keywords and replaces ids that are not text or numbers', () => {
    const junk = { toString: 1 }; // valid JSON that throws when turned into text
    const [topic] = sanitizeTopics([{ id: junk, name: 'A', keywords: ['chess', junk, null, 1984] }]);
    expect(topic.keywords).toEqual(['chess', '1984']);
    expect(topic.id).toEqual(expect.stringMatching(/./));
  });

  it('returns [] for non-arrays', () => {
    expect(sanitizeTopics(undefined)).toEqual([]);
  });
});
