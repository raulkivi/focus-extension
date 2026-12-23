import { describe, it, expect } from 'vitest';
import { badgeText } from '../../src/core/badge.js';

describe('badgeText', () => {
  it.each([
    [1, '1'],
    [42, '42'],
  ])('shows a positive count %s as %s', (count, text) => {
    expect(badgeText(count)).toBe(text);
  });

  it('caps counts that do not fit on the badge', () => {
    expect(badgeText(1000)).toBe('999+');
  });

  it.each([0, -3, 1.5, NaN, Infinity, '7', null, undefined, {}, [3]])('shows nothing for %s', (count) => {
    expect(badgeText(count)).toBe('');
  });
});
