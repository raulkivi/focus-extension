import { describe, it, expect } from 'vitest';
import { normalizeText, containsPhrase } from '../../src/core/text.js';

describe('normalizeText', () => {
  it('lowercases and collapses whitespace', () => {
    expect(normalizeText('  Hello   World\n')).toBe('hello world');
  });

  it('strips diacritics', () => {
    expect(normalizeText('Café Müller')).toBe('cafe muller');
  });

  it('turns punctuation into spaces but keeps + and # (c++, c#)', () => {
    expect(normalizeText('Rust: the guide! (C++, C#)')).toBe('rust the guide c++ c#');
  });

  it('handles null and undefined', () => {
    expect(normalizeText(null)).toBe('');
    expect(normalizeText(undefined)).toBe('');
  });
});

describe('containsPhrase', () => {
  it('matches whole words only', () => {
    expect(containsPhrase('learn rust today', 'rust')).toBe(true);
    expect(containsPhrase('trusty old car', 'rust')).toBe(false);
  });

  it('matches multi-word phrases', () => {
    expect(containsPhrase('intro to machine learning basics', 'machine learning')).toBe(true);
    expect(containsPhrase('machine for learning', 'machine learning')).toBe(false);
  });

  it('supports a trailing * as a prefix wildcard', () => {
    expect(containsPhrase('guitar lessons for beginners', 'lesson*')).toBe(true);
    expect(containsPhrase('a blessing', 'lesson*')).toBe(false);
  });

  it('matches symbols like c++ literally', () => {
    expect(containsPhrase('modern c++ tutorial', 'c++')).toBe(true);
    expect(containsPhrase('modern c tutorial', 'c++')).toBe(false);
  });

  it('never matches an empty phrase', () => {
    expect(containsPhrase('anything', '')).toBe(false);
  });
});
