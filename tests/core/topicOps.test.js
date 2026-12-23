import { describe, it, expect } from 'vitest';
import { addTopic, removeTopic, toggleTopic, setKeywords, toggleSurface } from '../../src/core/topicOps.js';
import { DEFAULT_SETTINGS } from '../../src/core/settings.js';

const base = { ...DEFAULT_SETTINGS, topics: [{ id: 'a', name: 'Rust', keywords: ['cargo'], enabled: true }] };

describe('topic operations (pure, return new settings)', () => {
  it('addTopic appends a new topic', () => {
    const next = addTopic(base, { name: 'Chess', keywords: 'openings, endgame' }, () => 'b');
    expect(next.topics.map((t) => t.name)).toEqual(['Rust', 'Chess']);
    expect(next.topics[1].keywords).toEqual(['openings', 'endgame']);
    expect(base.topics).toHaveLength(1);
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

  it('toggleSurface flips one surface', () => {
    const next = toggleSurface(base, 'search');
    expect(next.surfaces.search).toBe(false);
    expect(next.surfaces.home).toBe(true);
  });
});
