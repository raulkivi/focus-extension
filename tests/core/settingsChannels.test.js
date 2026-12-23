import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SettingsStore, DEFAULT_SETTINGS } from '../../src/core/settings.js';

class MemoryStorage {
  constructor(initial = {}) { this.data = { ...initial }; this.writes = []; this.listeners = []; }
  async get(key) { return key in this.data ? { [key]: this.data[key] } : {}; }
  async set(obj) {
    this.writes.push(obj);
    Object.assign(this.data, obj);
    this.listeners.forEach((fn) => fn(obj));
  }
  onChanged(fn) { this.listeners.push(fn); }
}

const jon = { id: 'j', name: 'Jon', handle: '@jonhoo', rule: 'allow' };
const rust = { id: 'r', name: 'Rust', keywords: [], enabled: true, humanOnly: false };

describe('SettingsStore: channels', () => {
  let storage;
  let store;
  beforeEach(() => {
    storage = new MemoryStorage({ settings: { topics: [rust] }, channels: [jon] });
    store = new SettingsStore(storage);
  });

  it('gives existing users an empty list', async () => {
    delete storage.data.channels;
    expect(DEFAULT_SETTINGS.channels).toEqual([]);
    expect(await store.load()).toMatchObject({ topics: [rust], channels: [] });
  });

  it('loads and sanitizes channels from their own key', async () => {
    storage.data.channels = [jon, { name: '' }, 7];
    expect((await store.load()).channels).toEqual([jon]);
  });

  it('writes only the channels key when only channels change', async () => {
    await store.update((s) => ({ ...s, channels: [] }));
    expect(storage.writes).toEqual([{ channels: [] }]);
    expect((await store.load()).topics).toEqual([rust]);
  });

  it('leaves the channels key alone when something else changes', async () => {
    await store.update((s) => ({ ...s, enabled: false }));
    expect(storage.writes).toHaveLength(1);
    expect(storage.writes[0]).not.toHaveProperty('channels');
    expect(storage.writes[0].settings).not.toHaveProperty('channels');
    expect((await store.load()).channels).toEqual([jon]);
  });

  it('writes both keys in one call when both change', async () => {
    await store.update((s) => ({ ...s, enabled: false, channels: [] }));
    expect(storage.writes).toEqual([{ settings: expect.objectContaining({ enabled: false }), channels: [] }]);
  });

  it('delivers complete settings whichever key changed', async () => {
    const seen = vi.fn();
    store.subscribe(seen);
    await store.update((s) => ({ ...s, enabled: false }));
    await vi.waitFor(() => expect(seen).toHaveBeenCalledTimes(1));
    expect(seen.mock.lastCall[0]).toMatchObject({ enabled: false, topics: [rust], channels: [jon] });
    await store.update((s) => ({ ...s, channels: [] }));
    await vi.waitFor(() => expect(seen).toHaveBeenCalledTimes(2));
    expect(seen.mock.lastCall[0]).toMatchObject({ enabled: false, topics: [rust], channels: [] });
  });

  it('ignores changes to other keys', async () => {
    const seen = vi.fn();
    store.subscribe(seen);
    await storage.set({ other: 1 });
    await store.load();
    expect(seen).not.toHaveBeenCalled();
  });
});
