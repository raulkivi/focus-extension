import { describe, it, expect, vi } from 'vitest';
import { chromeLocalStorage } from '../../src/core/chromeStorage.js';

const fakeChrome = () => ({
  storage: {
    local: { get: vi.fn(async (key) => ({ [key]: 'stored' })), set: vi.fn(async () => {}), remove: vi.fn(async () => {}) },
    sync: { get: vi.fn(), set: vi.fn() },
  },
});

describe('chromeLocalStorage', () => {
  it('reads from and writes to the local area, never the synced one', async () => {
    const chromeApi = fakeChrome();
    const storage = chromeLocalStorage(chromeApi);

    await expect(storage.get('aiLabels')).resolves.toEqual({ aiLabels: 'stored' });
    await storage.set({ aiLabels: {} });
    await storage.remove('aiLabels');

    expect(chromeApi.storage.local.get).toHaveBeenCalledWith('aiLabels');
    expect(chromeApi.storage.local.set).toHaveBeenCalledWith({ aiLabels: {} });
    expect(chromeApi.storage.local.remove).toHaveBeenCalledWith('aiLabels');
    expect(chromeApi.storage.sync.get).not.toHaveBeenCalled();
    expect(chromeApi.storage.sync.set).not.toHaveBeenCalled();
  });
});
