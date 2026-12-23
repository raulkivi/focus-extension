import { describe, it, expect } from 'vitest';
import { SettingsStore, DEFAULT_SETTINGS } from '../../src/core/settings.js';

class MemoryStorage {
  constructor(initial = {}) { this.data = { ...initial }; }
  async get(key) { return key in this.data ? { [key]: this.data[key] } : {}; }
  async set(obj) { Object.assign(this.data, obj); }
  onChanged() {}
}

const load = (stored) => new SettingsStore(new MemoryStorage({ settings: stored })).load();

describe('settings: pause, focus bar and dim fields', () => {
  it('defaults the new fields', async () => {
    expect(await new SettingsStore(new MemoryStorage()).load()).toMatchObject({
      pausedUntil: null, pauseLength: '15m', focusBar: true, dimHidden: false, videoLabels: false,
    });
  });

  it('keeps DEFAULT_SETTINGS frozen with the new fields', () => {
    expect(Object.isFrozen(DEFAULT_SETTINGS)).toBe(true);
    expect(DEFAULT_SETTINGS).toMatchObject({ pausedUntil: null, pauseLength: '15m', focusBar: true, dimHidden: false, videoLabels: false });
  });

  it.each(['x', -5, 0, NaN, Infinity, null, '1700000000000'])('drops invalid pausedUntil %s', async (value) => {
    expect((await load({ pausedUntil: value })).pausedUntil).toBe(null);
  });

  it('keeps a valid pausedUntil', async () => {
    expect((await load({ pausedUntil: 1_700_000_000_000 })).pausedUntil).toBe(1_700_000_000_000);
  });

  it.each(['15m', '1h', 'tomorrow'])('keeps pauseLength %s', async (value) => {
    expect((await load({ pauseLength: value })).pauseLength).toBe(value);
  });

  it.each(['2h', 1, null, ''])('drops invalid pauseLength %s', async (value) => {
    expect((await load({ pauseLength: value })).pauseLength).toBe('15m');
  });

  it.each([1, 'yes', null])('drops non-boolean focusBar, dimHidden and videoLabels %s', async (value) => {
    expect(await load({ focusBar: value, dimHidden: value, videoLabels: value })).toMatchObject({
      focusBar: true, dimHidden: false, videoLabels: false,
    });
  });

  it('round-trips valid values through update', async () => {
    const store = new SettingsStore(new MemoryStorage());
    await store.update((s) => ({ ...s, pausedUntil: 123, pauseLength: 'tomorrow', focusBar: false, dimHidden: true, videoLabels: true }));
    expect(await store.load()).toMatchObject({ pausedUntil: 123, pauseLength: 'tomorrow', focusBar: false, dimHidden: true, videoLabels: true });
  });

  it('keeps the AI fallback off unless it was switched on', async () => {
    expect(DEFAULT_SETTINGS.aiFallback).toBe(false);
    expect((await load({})).aiFallback).toBe(false);
    expect((await load({ aiFallback: 'yes' })).aiFallback).toBe(false);
    expect((await load({ aiFallback: true })).aiFallback).toBe(true);
  });

  it('still sanitizes the existing fields', async () => {
    const s = await load({ enabled: 'no', topics: [{ name: ' Rust ' }] });
    expect(s.enabled).toBe(true);
    expect(s.topics[0].name).toBe('Rust');
  });
});
