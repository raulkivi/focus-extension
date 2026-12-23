import { describe, it, expect } from 'vitest';
import { applyWelcome, WELCOME_SURFACES, addCustomPick } from '../../src/core/welcome.js';
import { DEFAULT_SETTINGS } from '../../src/core/settings.js';

const ids = () => { let n = 0; return () => `id${++n}`; };
const empty = () => ({ ...DEFAULT_SETTINGS, topics: [] });
const surfaces = { home: true, watch: true, search: false, shorts: true };

describe('applyWelcome', () => {
  it('adds pack topics with their keywords and custom topics without keywords', () => {
    const r = applyWelcome(empty(), { picked: ['Chess', 'Woodworking'], surfaces }, ids());
    expect(r.topics.map((t) => t.name)).toEqual(['Chess', 'Woodworking']);
    expect(r.topics[0].keywords).toContain('endgame');
    expect(r.topics[1].keywords).toEqual([]);
  });

  it('sets the four surfaces', () => {
    const r = applyWelcome(empty(), { picked: ['Chess'], surfaces }, ids());
    expect(r.surfaces).toEqual(surfaces);
  });

  it('skips topics that already exist', () => {
    const base = applyWelcome(empty(), { picked: ['Chess', 'Woodworking'], surfaces }, ids());
    const r = applyWelcome(base, { picked: ['chess', 'woodworking', 'Guitar'], surfaces }, ids());
    expect(r.topics.map((t) => t.name)).toEqual(['Chess', 'Woodworking', 'Guitar']);
  });
});

describe('addCustomPick', () => {
  it('trims, selects, and ignores blanks and case-insensitive duplicates', () => {
    const state = { custom: [], picked: [] };
    const a = addCustomPick(state, '  Woodworking ');
    expect(a).toEqual({ custom: ['Woodworking'], picked: ['Woodworking'] });
    expect(addCustomPick(a, 'woodworking')).toBe(a);
    expect(addCustomPick(a, '   ')).toBe(a);
  });
  it('selects an existing pack name instead of adding a custom topic', () => {
    expect(addCustomPick({ custom: [], picked: [] }, 'chess')).toEqual({ custom: [], picked: ['Chess'] });
  });
});

it('maps checkbox names to surfaces', () => {
  expect(WELCOME_SURFACES.map((s) => s.surface)).toEqual(['home', 'watch', 'search', 'shorts']);
  expect(WELCOME_SURFACES.find((s) => s.surface === 'search').on).toBe(false);
});
