import { describe, it, expect } from 'vitest';
import { pauseEnd, isPaused, isFiltering, remainingMinutes, pauseButtonLabel } from '../../src/core/pause.js';

const at = (y, m, d, h, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const MIN = 60_000;

describe('pauseEnd', () => {
  const now = at(2026, 10, 28, 14, 10);

  it('adds 15 minutes', () => expect(pauseEnd(now, '15m')).toBe(now + 15 * MIN));
  it('adds one hour', () => expect(pauseEnd(now, '1h')).toBe(now + 60 * MIN));

  it.each([
    ['06:30 → 07:00 the same day', at(2026, 10, 28, 6, 30), at(2026, 10, 28, 7)],
    ['07:00 → 07:00 the next day', at(2026, 10, 28, 7), at(2026, 10, 29, 7)],
    ['14:10 → 07:00 the next day', at(2026, 10, 28, 14, 10), at(2026, 10, 29, 7)],
    ['23:59 → 07:00 the next day', at(2026, 10, 28, 23, 59), at(2026, 10, 29, 7)],
    ['month end rolls over', at(2026, 10, 31, 22), at(2026, 11, 1, 7)],
  ])('tomorrow: %s', (_name, from, expected) => {
    expect(pauseEnd(from, 'tomorrow')).toBe(expected);
  });

  it('throws on an unknown length', () => {
    expect(() => pauseEnd(now, '2h')).toThrow('Unknown pause length: 2h');
  });
});

describe('isPaused / isFiltering / remainingMinutes', () => {
  const now = at(2026, 10, 28, 12);

  it('is paused before pausedUntil', () => {
    expect(isPaused({ enabled: true, pausedUntil: now + 1 }, now)).toBe(true);
  });

  it('is not paused at or after pausedUntil, or without one', () => {
    expect(isPaused({ enabled: true, pausedUntil: now }, now)).toBe(false);
    expect(isPaused({ enabled: true, pausedUntil: now - MIN }, now)).toBe(false);
    expect(isPaused({ enabled: true, pausedUntil: null }, now)).toBe(false);
    expect(isPaused({ enabled: true }, now)).toBe(false);
  });

  it('filters only when enabled and not paused', () => {
    expect(isFiltering({ enabled: true, pausedUntil: null }, now)).toBe(true);
    expect(isFiltering({ enabled: false, pausedUntil: null }, now)).toBe(false);
    expect(isFiltering({ enabled: true, pausedUntil: now + MIN }, now)).toBe(false);
  });

  it('rounds the remaining minutes up while paused', () => {
    expect(remainingMinutes({ pausedUntil: now + 14 * MIN + 1 }, now)).toBe(15);
    expect(remainingMinutes({ pausedUntil: now + 15 * MIN }, now)).toBe(15);
  });

  it('reports 0 minutes when not paused', () => {
    expect(remainingMinutes({ pausedUntil: null }, now)).toBe(0);
    expect(remainingMinutes({ pausedUntil: now - MIN }, now)).toBe(0);
  });
});

describe('pauseButtonLabel', () => {
  it.each([
    ['15m', 'Pause 15 min'],
    ['1h', 'Pause 1 hour'],
    ['tomorrow', 'Pause until tomorrow'],
  ])('%s → %s', (length, label) => expect(pauseButtonLabel(length)).toBe(label));

  it('throws on an unknown length', () => {
    expect(() => pauseButtonLabel('2h')).toThrow('Unknown pause length: 2h');
  });
});
