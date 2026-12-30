// Random-input tests for code that parses data the user did not write: backups, synced settings, the label cache, titles.
// A failure prints a seed and the smallest failing input. Copy that input into the module's own test before fixing it.
import { describe, it } from 'vitest';
import fc from 'fast-check';
import { exportBackup, importBackup } from '../../src/core/backup.js';
import { addChannel, parseHandle, sameChannel, sanitizeChannels } from '../../src/core/channels.js';
import { LABEL_CACHE_KEY, LabelCache } from '../../src/core/labelCache.js';
import { DEFAULT_SETTINGS, SettingsStore } from '../../src/core/settings.js';
import { compilePhrase, containsPhrase, normalizeText } from '../../src/core/text.js';
import { sanitizeTopics } from '../../src/core/topics.js';

const EMPTY = { ...DEFAULT_SETTINGS, topics: [], channels: [] };
const NOT_A_BACKUP = 'Not a Focus backup';
const DAY_MS = 86400000;

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const text = fc.string({ unit: 'grapheme', maxLength: 30 });
// Few distinct names and handles, so that random lists hold duplicates and near-duplicates.
const name = fc.oneof(fc.constantFrom('Ann', 'ann ', 'Ánn', 'Bob', '🎵', ' '), text);
const handle = fc.oneof(fc.constantFrom(null, '@a', 'A', '@b', '', 'not a handle'), text);
// Valid JSON that throws when turned into text.
const junk = fc.oneof(fc.jsonValue(), fc.constant({ toString: 1 }));
const channel = fc.record({ name, handle, rule: fc.constantFrom('allow', 'block') });
const topic = fc.record({ name, keywords: fc.array(fc.oneof({ weight: 4, arbitrary: text }, junk), { maxLength: 5 }), enabled: fc.boolean(), humanOnly: fc.boolean() });
/** A list of plausible entries mixed with any JSON value. */
const listOf = (entry) => fc.oneof(fc.array(fc.oneof({ weight: 4, arbitrary: entry }, junk), { maxLength: 12 }), junk);
const backup = fc.record({
  app: fc.constant('youtube-focus'), version: fc.constant(1), topics: listOf(topic), channels: listOf(channel),
}).map((value) => JSON.stringify(value));

const property = (...args) => fc.assert(fc.property(...args), { numRuns: 500 });
const asyncProperty = (...args) => fc.assert(fc.asyncProperty(...args), { numRuns: 300 });

const distinct = (channels) => channels.every((a, i) => channels.slice(i + 1).every((b) => !sameChannel(a, b)));

describe('backup import with random input', () => {
  it('refuses text that is not a backup with one clear message', () => {
    property(fc.oneof(fc.string(), fc.json()), (input) => {
      try {
        importBackup(EMPTY, input);
        return false;
      } catch (error) {
        return error.message === NOT_A_BACKUP;
      }
    });
  });

  it('imports any backup without an error, and its counts match the result', () => {
    property(backup, (input) => {
      const result = importBackup(EMPTY, input);
      return result.added === result.settings.topics.length + result.settings.channels.length
        && result.humanOnlyTopics === result.settings.topics.filter((t) => t.humanOnly).length
        && result.hiddenChannels === result.settings.channels.filter((c) => c.rule === 'block').length;
    });
  });

  it('adds nothing when the same backup is imported again', () => {
    property(backup, (input) => {
      const first = importBackup(EMPTY, input).settings;
      const second = importBackup(first, input);
      return second.added === 0 && same(second.settings, first);
    });
  });

  it('restores what it exported', () => {
    property(backup, (input) => {
      const { settings } = importBackup(EMPTY, input);
      const exported = exportBackup(settings);
      return exportBackup(importBackup(EMPTY, exported).settings) === exported;
    });
  });
});

describe('stored settings with random input', () => {
  it('lists each channel once, with a name, a valid handle and a known rule', () => {
    property(listOf(channel), (value) => {
      const channels = sanitizeChannels(value);
      return distinct(channels) && channels.every((c) =>
        c.name.trim() !== '' && ['allow', 'block'].includes(c.rule) && (c.handle === null || parseHandle(c.handle) === c.handle));
    });
  });

  it('still lists each channel once after any series of additions', () => {
    property(fc.array(channel, { maxLength: 8 }), (inputs) => {
      const add = (settings, input) => {
        try { return addChannel(settings, input); } catch { return settings; } // refused input changes nothing
      };
      return distinct(inputs.reduce(add, EMPTY).channels);
    });
  });

  it('leaves topics and channels alone once they are clean', () => {
    property(listOf(topic), listOf(channel), (topicValue, channelValue) => {
      const topics = sanitizeTopics(topicValue);
      const channels = sanitizeChannels(channelValue);
      return same(sanitizeTopics(topics), topics) && same(sanitizeChannels(channels), channels);
    });
  });

  it('loads any stored value', async () => {
    await asyncProperty(fc.jsonValue(), fc.jsonValue(), async (settings, channels) => {
      const loaded = await new SettingsStore({ get: async () => ({ settings, channels }) }).load();
      return same(Object.keys(loaded).sort(), Object.keys(DEFAULT_SETTINGS).sort());
    });
  });
});

describe('phrases with random input', () => {
  it('normalizes any text to a stable form', () => {
    property(fc.string({ unit: 'binary' }), (value) => normalizeText(normalizeText(value)) === normalizeText(value));
  });

  it('compiles any phrase, and finds it inside a longer title', () => {
    property(text, text, text, (before, phrase, after) =>
      compilePhrase(phrase) === null || containsPhrase(normalizeText(`${before} ${phrase} ${after}`), phrase));
  });
});

describe('stored label cache with random input', () => {
  const id = fc.string({ unit: fc.constantFrom('a', 'B', '-', '_', '7'), minLength: 10, maxLength: 12 });
  const entry = fc.oneof(fc.tuple(fc.constantFrom(0, 1, 2), fc.integer({ min: -1, max: 110 })), junk);

  it('loads and saves any stored value, and writes back only valid answers', async () => {
    await asyncProperty(fc.oneof(fc.dictionary(id, entry), junk), async (stored) => {
      let written;
      const storage = { get: async () => ({ [LABEL_CACHE_KEY]: stored }), set: async (value) => { written = value[LABEL_CACHE_KEY]; } };
      const cache = new LabelCache({ storage, now: () => 100 * DAY_MS, maxEntries: 5 });
      await cache.load();
      cache.set('abcdefghijk', true);
      await cache.save();
      const entries = Object.entries(written);
      return entries.length <= 5 && same(written.abcdefghijk, [1, 100]) && entries.every(([key, [flag, day]]) =>
        /^[\w-]{11}$/.test(key) && (flag === 0 || flag === 1) && day <= 100 && 100 - day <= (flag ? 90 : 7));
    });
  });
});
