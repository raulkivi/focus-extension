import { describe, it, expect } from 'vitest';
import { exportBackup, importBackup } from '../../src/core/backup.js';
import { DEFAULT_SETTINGS } from '../../src/core/settings.js';

const settings = (topics) => ({ ...DEFAULT_SETTINGS, topics });
const rust = { id: 'r1', name: 'Rust', keywords: ['tokio'], enabled: true, humanOnly: false };
const chess = { id: 'c1', name: 'Chess', keywords: [], enabled: false, humanOnly: false };
const manual = { id: 'm1', name: 'Haskell', keywords: [], enabled: true, humanOnly: true };

describe('exportBackup', () => {
  it('writes the versioned format without ids', () => {
    expect(JSON.parse(exportBackup(settings([rust, chess])))).toEqual({
      app: 'youtube-focus',
      version: 1,
      topics: [
        { name: 'Rust', keywords: ['tokio'], enabled: true, humanOnly: false },
        { name: 'Chess', keywords: [], enabled: false, humanOnly: false },
      ],
      channels: [],
    });
  });

  it('exports the humanOnly flag without ids', () => {
    expect(JSON.parse(exportBackup(settings([manual]))).topics).toEqual([
      { name: 'Haskell', keywords: [], enabled: true, humanOnly: true },
    ]);
  });

  it('pretty-prints with two spaces', () => {
    expect(exportBackup(settings([]))).toBe(JSON.stringify({ app: 'youtube-focus', version: 1, topics: [], channels: [] }, null, 2));
  });
});

describe('importBackup', () => {
  it('round-trips into empty settings with fresh ids', () => {
    const { settings: next, added, skipped } = importBackup(settings([]), exportBackup(settings([rust, chess])));
    expect(added).toBe(2);
    expect(skipped).toBe(0);
    expect(next.topics.map(({ name, keywords, enabled, humanOnly }) => ({ name, keywords, enabled, humanOnly }))).toEqual([
      { name: 'Rust', keywords: ['tokio'], enabled: true, humanOnly: false },
      { name: 'Chess', keywords: [], enabled: false, humanOnly: false },
    ]);
    for (const t of next.topics) expect(typeof t.id).toBe('string');
  });

  it('round-trips humanOnly true and false', () => {
    const { settings: next } = importBackup(settings([]), exportBackup(settings([manual, rust])));
    expect(next.topics.map((t) => t.humanOnly)).toEqual([true, false]);
  });

  it('imports a backup made before the field existed as false', () => {
    const old = JSON.stringify({ app: 'youtube-focus', version: 1, topics: [{ name: 'Rust', keywords: ['tokio'], enabled: true }] });
    const { settings: next } = importBackup(settings([]), old);
    expect(next.topics[0].humanOnly).toBe(false);
  });

  it('imports a junk humanOnly value as false', () => {
    const backup = JSON.stringify({ app: 'youtube-focus', version: 1, topics: [{ name: 'Rust', humanOnly: 'yes' }] });
    const { settings: next } = importBackup(settings([]), backup);
    expect(next.topics[0].humanOnly).toBe(false);
  });

  it('skips topics whose name exists, in any case', () => {
    const backup = JSON.stringify({ app: 'youtube-focus', version: 1, topics: [{ name: 'rust' }, { name: 'Guitar', keywords: ['chords'] }] });
    const { settings: next, added, skipped } = importBackup(settings([rust]), backup);
    expect(added).toBe(1);
    expect(skipped).toBe(1);
    expect(next.topics.map((t) => t.name)).toEqual(['Rust', 'Guitar']);
  });

  it('drops junk entries through sanitizeTopics', () => {
    const backup = JSON.stringify({ app: 'youtube-focus', version: 1, topics: [{ name: '' }, 42, { name: 'Chess' }] });
    expect(importBackup(settings([]), backup).added).toBe(1);
  });

  it.each([
    ['malformed JSON', '{nope'],
    ['wrong app', JSON.stringify({ app: 'other', version: 1, topics: [] })],
    ['wrong version', JSON.stringify({ app: 'youtube-focus', version: 2, topics: [] })],
    ['not an object', '[]'],
  ])('rejects %s', (_name, text) => {
    expect(() => importBackup(settings([]), text)).toThrow('Not a Focus backup');
  });

  it('does not mutate the input settings', () => {
    const input = settings([]);
    importBackup(input, exportBackup(settings([rust])));
    expect(input.topics).toEqual([]);
  });
});

describe('channels in backups', () => {
  const jon = { id: 'j', name: 'Jon', handle: '@jonhoo', rule: 'allow' };
  const bait = { id: 'b', name: 'Bait', handle: null, rule: 'block' };
  const withChannels = (...channels) => ({ ...DEFAULT_SETTINGS, channels });

  it('round-trips channels with fresh ids', () => {
    const text = exportBackup(withChannels(jon, bait));
    expect(JSON.parse(text).channels).toEqual([
      { name: 'Jon', handle: '@jonhoo', rule: 'allow' }, { name: 'Bait', handle: null, rule: 'block' },
    ]);
    const { settings: next, added, skipped } = importBackup(withChannels(), text);
    expect({ added, skipped }).toEqual({ added: 2, skipped: 0 });
    expect(next.channels).toMatchObject([{ name: 'Jon', rule: 'allow' }, { name: 'Bait', rule: 'block' }]);
    expect(next.channels.map((c) => c.id)).not.toContain('j');
  });

  it('keeps the current rule of a channel that is already listed', () => {
    const text = exportBackup(withChannels({ ...jon, rule: 'block' }, bait));
    const { settings: next, added, skipped } = importBackup(withChannels(jon), text);
    expect({ added, skipped }).toEqual({ added: 1, skipped: 1 });
    expect(next.channels[0]).toEqual(jon);
  });

  it('imports backups made before channels existed', () => {
    const old = JSON.stringify({ app: 'youtube-focus', version: 1, topics: [{ name: 'Rust' }] });
    expect(importBackup(withChannels(jon), old).settings.channels).toEqual([jon]);
  });

  it('refuses an import that would exceed the channel limit', () => {
    const many = Array.from({ length: 100 }, (_, i) => ({ ...bait, id: `${i}`, name: `C${i}` }));
    expect(() => importBackup(withChannels(jon), exportBackup(withChannels(...many)))).toThrow('up to 100 channels');
  });
});

// The options page reports these, because a shared backup may hide channels or turn on requests to YouTube.
describe('effects of an import', () => {
  const block = (name) => ({ id: name, name, handle: null, rule: 'block' });
  const backupOf = (topics, channels = []) => exportBackup({ ...DEFAULT_SETTINGS, topics, channels });

  it('counts the added human-only topics and hidden channels', () => {
    const text = backupOf([manual, rust], [block('Bait'), block('Loud'), { ...block('Jon'), rule: 'allow' }]);
    expect(importBackup(settings([]), text)).toMatchObject({ added: 5, humanOnlyTopics: 1, hiddenChannels: 2 });
  });

  it('does not count what was skipped', () => {
    const existing = { ...DEFAULT_SETTINGS, topics: [{ ...manual, humanOnly: false }], channels: [{ ...block('Bait'), rule: 'allow' }] };
    expect(importBackup(existing, backupOf([manual], [block('Bait')])))
      .toMatchObject({ added: 0, skipped: 2, humanOnlyTopics: 0, hiddenChannels: 0 });
  });

  it('counts a human-only topic that is switched off, because its requests start once it is switched on', () => {
    expect(importBackup(settings([]), backupOf([{ ...manual, enabled: false }])).humanOnlyTopics).toBe(1);
  });
});
