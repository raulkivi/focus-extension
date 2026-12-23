import { sanitizeChannels } from './channels.js';
import { sanitizeTopics } from './topics.js';

const KEY = 'settings';
// chrome.storage.sync limits each item to 8 KB, so channels must not share one with the topics.
const CHANNELS_KEY = 'channels';

/** Selectable durations for a focus pause, in user-facing order. */
export const PAUSE_LENGTHS = Object.freeze(['15m', '1h', 'tomorrow']);

/** Surfaces: home feed, search results, watch-page sidebar, Shorts shelves. */
export const DEFAULT_SETTINGS = Object.freeze({
  enabled: true,
  surfaces: Object.freeze({ home: true, search: true, watch: true, shorts: true }),
  topics: Object.freeze([]),
  channels: Object.freeze([]),
  pausedUntil: null,
  pauseLength: '15m',
  focusBar: true,
  dimHidden: false,
  videoLabels: false,
  aiFallback: false,
});

function sanitize(raw, channels) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const surfaces = { ...DEFAULT_SETTINGS.surfaces };
  for (const name of Object.keys(surfaces)) {
    if (typeof s.surfaces?.[name] === 'boolean') surfaces[name] = s.surfaces[name];
  }
  const pausedUntil =
    typeof s.pausedUntil === 'number' && Number.isFinite(s.pausedUntil) && s.pausedUntil > 0
      ? s.pausedUntil
      : null;
  const pauseLength = PAUSE_LENGTHS.includes(s.pauseLength)
    ? s.pauseLength
    : DEFAULT_SETTINGS.pauseLength;
  return {
    enabled: typeof s.enabled === 'boolean' ? s.enabled : DEFAULT_SETTINGS.enabled,
    surfaces,
    topics: sanitizeTopics(s.topics),
    channels: sanitizeChannels(channels),
    pausedUntil,
    pauseLength,
    focusBar: typeof s.focusBar === 'boolean' ? s.focusBar : DEFAULT_SETTINGS.focusBar,
    dimHidden: typeof s.dimHidden === 'boolean' ? s.dimHidden : DEFAULT_SETTINGS.dimHidden,
    videoLabels: typeof s.videoLabels === 'boolean' ? s.videoLabels : DEFAULT_SETTINGS.videoLabels,
    aiFallback: typeof s.aiFallback === 'boolean' ? s.aiFallback : DEFAULT_SETTINGS.aiFallback,
  };
}

const changed = (a, b) => JSON.stringify(a) !== JSON.stringify(b);

/**
 * Persists settings through a storage adapter with the shape
 * `{ get(key), set(obj), onChanged(listener) }` (see chromeStorage.js),
 * so it can be tested with an in-memory fake.
 */
export class SettingsStore {
  constructor(storage) {
    this.storage = storage;
  }

  async load() {
    const [main, list] = await Promise.all([this.storage.get(KEY), this.storage.get(CHANNELS_KEY)]);
    return sanitize(main?.[KEY], list?.[CHANNELS_KEY]);
  }

  async update(change) {
    const before = await this.load();
    const requested = change(before);
    const next = sanitize(requested, requested.channels);
    const { channels, ...main } = next;
    const { channels: channelsBefore, ...mainBefore } = before;
    // Write only what changed, so editing topics can never overwrite the channel list.
    const writes = {};
    if (changed(main, mainBefore)) writes[KEY] = main;
    if (changed(channels, channelsBefore)) writes[CHANNELS_KEY] = channels;
    if (Object.keys(writes).length) await this.storage.set(writes);
    return next;
  }

  /** A change event carries only the changed key, so reload to deliver complete settings. */
  subscribe(listener) {
    this.storage.onChanged(async (changes) => {
      if (KEY in changes || CHANNELS_KEY in changes) listener(await this.load());
    });
  }
}
