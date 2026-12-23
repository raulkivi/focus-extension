import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SettingsStore, DEFAULT_SETTINGS } from '../../src/core/settings.js';

class MemoryStorage {
  constructor(initial = {}) { this.data = { ...initial }; this.listeners = []; }
  async get(key) { return key in this.data ? { [key]: this.data[key] } : {}; }
  async set(obj) {
    Object.assign(this.data, obj);
    this.listeners.forEach((fn) => fn(obj));
  }
  onChanged(fn) { this.listeners.push(fn); }
}

describe('SettingsStore', () => {
  let storage;
  let store;
  beforeEach(() => {
    storage = new MemoryStorage();
    store = new SettingsStore(storage);
  });

  it('returns defaults when nothing is stored', async () => {
    expect(await store.load()).toEqual(DEFAULT_SETTINGS);
  });

  it('defaults to enabled with every surface filtered', () => {
    expect(DEFAULT_SETTINGS.enabled).toBe(true);
    expect(DEFAULT_SETTINGS.surfaces).toEqual({ home: true, search: true, watch: true, shorts: true });
  });

  it('merges partial stored settings with defaults and sanitizes topics', async () => {
    storage.data.settings = { enabled: false, surfaces: { search: false }, topics: [{ id: 'a', name: 'Chess' }, {}] };
    const s = await store.load();
    expect(s.enabled).toBe(false);
    expect(s.surfaces).toEqual({ home: true, search: false, watch: true, shorts: true });
    expect(s.topics).toEqual([{ id: 'a', name: 'Chess', keywords: [], enabled: true, humanOnly: false }]);
  });

  it('update() applies a change function and persists', async () => {
    await store.update((s) => ({ ...s, enabled: false }));
    expect(storage.data.settings.enabled).toBe(false);
    expect((await store.load()).enabled).toBe(false);
  });

  it('subscribe() delivers sanitized settings on change', async () => {
    const seen = [];
    store.subscribe((s) => seen.push(s));
    await store.update((s) => ({ ...s, surfaces: { ...s.surfaces, home: false } }));
    await vi.waitFor(() => expect(seen).toHaveLength(1));
    expect(seen[0].surfaces.home).toBe(false);
  });
});
