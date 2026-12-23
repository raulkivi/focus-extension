import { describe, it, expect } from 'vitest';
import { TOPIC_PACKS, applyPacks } from '../../src/core/packs.js';
import { DEFAULT_SETTINGS } from '../../src/core/settings.js';

const ids = () => { let n = 0; return () => `id${++n}`; };
const empty = () => ({ ...DEFAULT_SETTINGS, topics: [] });

describe('TOPIC_PACKS', () => {
  it('lists the eight packs in order', () => {
    expect(TOPIC_PACKS.map((p) => p.name)).toEqual([
      'Rust programming', 'Chess', 'Cooking', 'Guitar', 'Fitness', 'Photography', 'Machine learning', 'History',
    ]);
  });

  it('has the specified keywords', () => {
    const byName = Object.fromEntries(TOPIC_PACKS.map((p) => [p.name, p.keywords]));
    expect(byName['Rust programming']).toEqual(['rust', 'cargo', 'tokio', 'borrow checker']);
    expect(byName.Chess).toEqual(['openings', 'endgame', 'gambit*']);
    expect(byName.History).toEqual(['ancient', 'medieval', 'archaeolog*']);
  });

  it('is frozen', () => {
    expect(Object.isFrozen(TOPIC_PACKS)).toBe(true);
  });
});

describe('applyPacks', () => {
  it('adds named packs as enabled topics with their keywords', () => {
    const next = applyPacks(empty(), ['Chess', 'Guitar'], ids());
    expect(next.topics).toEqual([
      { id: 'id1', name: 'Chess', keywords: ['openings', 'endgame', 'gambit*'], enabled: true, humanOnly: false },
      { id: 'id2', name: 'Guitar', keywords: ['chords', 'fingerstyle', 'riff*'], enabled: true, humanOnly: false },
    ]);
  });

  it('skips packs whose name already exists, in any case', () => {
    const once = applyPacks(empty(), ['Chess'], ids());
    const twice = applyPacks({ ...once, topics: [{ ...once.topics[0], name: 'CHESS' }] }, ['Chess', 'Cooking'], ids());
    expect(twice.topics.map((t) => t.name)).toEqual(['CHESS', 'Cooking']);
  });

  it('ignores unknown names', () => {
    expect(applyPacks(empty(), ['Knitting'], ids()).topics).toEqual([]);
  });

  it('does not mutate its input', () => {
    const input = empty();
    applyPacks(input, ['Chess'], ids());
    expect(input.topics).toEqual([]);
  });
});
