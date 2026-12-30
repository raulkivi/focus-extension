/** Adapter from chrome.storage.sync to the SettingsStore storage interface. */
export function chromeSyncStorage(chromeApi = globalThis.chrome) {
  const area = chromeApi.storage.sync;
  return {
    get: (key) => area.get(key),
    set: (obj) => area.set(obj),
    onChanged(listener) {
      chromeApi.storage.onChanged.addListener((changes, areaName) => {
        if (areaName !== 'sync') return;
        const values = {};
        for (const [k, v] of Object.entries(changes)) values[k] = v.newValue;
        listener(values);
      });
    },
  };
}

/** Adapter from chrome.storage.local, for data that is kept on this computer and never synced. */
export function chromeLocalStorage(chromeApi = globalThis.chrome) {
  const area = chromeApi.storage.local;
  return {
    get: (key) => area.get(key),
    set: (obj) => area.set(obj),
    remove: (key) => area.remove(key),
  };
}
