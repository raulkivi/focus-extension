import { describe, it, expect } from 'vitest';
import { addTopic, removeTopic, restoreTopic, toggleTopic, setKeywords, toggleSurface, toggleHumanOnly } from '../../src/core/topicOps.js';
import { DEFAULT_SETTINGS } from '../../src/core/settings.js';

const base = { ...DEFAULT_SETTINGS, topics: [{ id: 'a', name: 'Rust', keywords: ['cargo'], enabled: true }] };
const mixed = {
  ...DEFAULT_SETTINGS,
  topics: [
    { id: 'a', name: 'Rust', keywords: ['cargo'], enabled: true, humanOnly: true },
    { id: 'b', name: 'Chess', keywords: [], enabled: false, humanOnly: false },
  ],
};

describe('topic operations (pure, return new settings)', () => {
  it('addTopic appends a new topic', () => {
    const next = addTopic(base, { name: 'Chess', keywords: 'openings, endgame' }, () => 'b');
    expect(next.topics.map((t) => t.name)).toEqual(['Rust', 'Chess']);
    expect(next.topics[1].keywords).toEqual(['openings', 'endgame']);
    expect(base.topics).toHaveLength(1);
  });

  it('addTopic passes humanOnly through to the new topic', () => {
    const next = addTopic(base, { name: 'Chess', humanOnly: true }, () => 'b');
    expect(next.topics[1].humanOnly).toBe(true);
  });

  it('addTopic rejects a duplicate name (case-insensitive)', () => {
    expect(() => addTopic(base, { name: 'rust' })).toThrow(/already/i);
  });

  it('removeTopic removes by id', () => {
    expect(removeTopic(base, 'a').topics).toEqual([]);
  });

  it('toggleTopic flips enabled', () => {
    expect(toggleTopic(base, 'a').topics[0].enabled).toBe(false);
  });

  it('setKeywords replaces keywords', () => {
    expect(setKeywords(base, 'a', 'tokio, serde').topics[0].keywords).toEqual(['tokio', 'serde']);
  });

  it('toggleTopic keeps humanOnly', () => {
    const next = toggleTopic(mixed, 'a');
    expect(next.topics[0]).toEqual({ id: 'a', name: 'Rust', keywords: ['cargo'], enabled: false, humanOnly: true });
  });

  it('setKeywords keeps humanOnly', () => {
    const next = setKeywords(mixed, 'a', 'tokio, serde');
    expect(next.topics[0]).toEqual({ id: 'a', name: 'Rust', keywords: ['tokio', 'serde'], enabled: true, humanOnly: true });
  });

  it('toggleHumanOnly flips only the named topic', () => {
    const next = toggleHumanOnly(mixed, 'a');
    expect(next.topics[0].humanOnly).toBe(false);
    expect(next.topics[1].humanOnly).toBe(false);
    expect(toggleHumanOnly(next, 'a').topics[0].humanOnly).toBe(true);
  });

  it('toggleHumanOnly does not mutate its input', () => {
    toggleHumanOnly(mixed, 'a');
    expect(mixed.topics[0].humanOnly).toBe(true);
  });

  it('toggleHumanOnly on an unknown id returns equal content', () => {
    const next = toggleHumanOnly(mixed, 'nope');
    expect(next).toEqual(mixed);
  });

  it('toggleSurface flips one surface', () => {
    const next = toggleSurface(base, 'search');
    expect(next.surfaces.search).toBe(false);
    expect(next.surfaces.home).toBe(true);
  });
});

describe('restoreTopic', () => {
  const trio = {
    ...DEFAULT_SETTINGS,
    topics: [
      { id: 'a', name: 'Rust', keywords: ['cargo'], enabled: true, humanOnly: false },
      { id: 'b', name: 'Chess', keywords: ['openings'], enabled: false, humanOnly: true },
      { id: 'c', name: 'Go', keywords: [], enabled: true, humanOnly: false },
    ],
  };
  const chess = trio.topics[1];
  const pair = {
    ...DEFAULT_SETTINGS,
    topics: [
      { id: 'x', name: 'X', keywords: [], enabled: true },
      { id: 'y', name: 'Y', keywords: [], enabled: true },
    ],
  };
  const fresh = { id: 'z', name: 'Zed', keywords: ['k'], enabled: false, humanOnly: true };

  it('restoring a removed topic at its old index gives back the original settings', () => {
    trio.topics.forEach((topic, index) => {
      const afterRemove = removeTopic(trio, topic.id);
      expect(restoreTopic(afterRemove, topic, index)).toEqual(trio);
    });
  });

  it('inserts a shallow copy that keeps every field', () => {
    const next = restoreTopic(removeTopic(trio, 'b'), chess, 1);
    expect(next.topics[1]).toEqual(chess);
    expect(next.topics[1]).not.toBe(chess);
    expect(next.topics[1].keywords).toEqual(['openings']);
    expect(next.topics[1].enabled).toBe(false);
    expect(next.topics[1].humanOnly).toBe(true);
  });

  it('does not mutate the input settings or their topics arrays', () => {
    const without = removeTopic(trio, 'b');
    restoreTopic(without, chess, 1);
    restoreTopic(trio, chess, 0);
    expect(without.topics.map((t) => t.id)).toEqual(['a', 'c']);
    expect(trio.topics.map((t) => t.id)).toEqual(['a', 'b', 'c']);
    expect(chess.enabled).toBe(false);
  });

  it('uses integer indices from 0 to the length as they are', () => {
    for (const index of [0, 1, 2]) {
      const next = restoreTopic(pair, fresh, index);
      expect(next.topics).toHaveLength(3);
      expect(next.topics[index]).toEqual(fresh);
      expect(next.topics[index]).not.toBe(fresh);
    }
  });

  it('appends for indices at or beyond the end', () => {
    for (const index of [2, 3, 1000, 1e20, Infinity]) {
      const next = restoreTopic(pair, fresh, index);
      expect(next.topics).toHaveLength(3);
      expect(next.topics[2]).toEqual(fresh);
    }
  });

  it('prepends for negative indices and -Infinity', () => {
    for (const index of [-1, -1000, -1e20, -Infinity]) {
      const next = restoreTopic(pair, fresh, index);
      expect(next.topics).toHaveLength(3);
      expect(next.topics[0]).toEqual(fresh);
    }
  });

  it('appends for non-integer indices', () => {
    for (const index of [1.5, NaN, '1', null, undefined]) {
      const next = restoreTopic(pair, fresh, index);
      expect(next.topics).toHaveLength(3);
      expect(next.topics[2]).toEqual(fresh);
    }
  });

  it('ignores a topic whose id is already present', () => {
    const next = restoreTopic(pair, { ...fresh, id: 'x' }, 0);
    expect(next.topics).toHaveLength(2);
    expect(next.topics[0]).toEqual(pair.topics[0]);
  });

  it('ignores a topic whose name matches after trim and lowercasing', () => {
    const next = restoreTopic(pair, { ...fresh, id: 'w', name: ' x ' }, 0);
    expect(next.topics).toHaveLength(2);
    expect(next.topics[0]).toEqual(pair.topics[0]);
  });

  it('returns equal settings for junk topics', () => {
    const junk = [
      null, undefined, 'chess', 42, [],
      {}, { id: 'q' }, { name: 'Q' },
      { id: '', name: 'Q' }, { id: 7, name: 'Q' }, { id: 'q', name: 5 },
      { id: 'q', name: '' }, { id: 'q', name: '   ' },
    ];
    for (const topic of junk) {
      const next = restoreTopic(pair, topic, 0);
      expect(next).toEqual(pair);
      expect(pair.topics).toHaveLength(2);
    }
  });

  it('restores into an empty topics list', () => {
    const empty = { ...DEFAULT_SETTINGS, topics: [] };
    const next = restoreTopic(empty, fresh, 0);
    expect(next.topics).toHaveLength(1);
    expect(next.topics[0]).toEqual(fresh);
    expect(next.topics[0]).not.toBe(fresh);
  });
});
