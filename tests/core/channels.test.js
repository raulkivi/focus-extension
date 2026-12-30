import { describe, it, expect } from 'vitest';
import {
  MAX_CHANNELS, parseHandle, sameChannel, createChannel, sanitizeChannels, addChannel, moveChannel, removeChannel, clearChannel,
} from '../../src/core/channels.js';

const jon = { id: 'j', name: 'Jon Gjengset', handle: '@jonhoo', rule: 'allow' };
const rusty = { id: 'r', name: "Let's Get Rusty", handle: null, rule: 'block' };
const settings = (...channels) => ({ enabled: true, channels });
const newId = () => 'new';

describe('parseHandle', () => {
  it.each([
    ['@JonHoo', '@jonhoo'],
    ['  jonhoo ', '@jonhoo'],
    ['@Velum-Theory', '@velum-theory'],
    ['@a.b_c·d', '@a.b_c·d'],
    ['@канал', '@канал'],
    ['', null],
    ['@', null],
    [undefined, null],
    [42, null],
    ['@two words', null],
    ['youtube.com/@jonhoo', null],
  ])('%j becomes %j', (input, expected) => expect(parseHandle(input)).toBe(expected));
});

describe('sameChannel', () => {
  const same = (a, b) => sameChannel({ handle: null, ...a }, { handle: null, ...b });

  it('compares handles when both sides have one, whatever the names say', () => {
    expect(same({ name: 'Old', handle: '@a' }, { name: 'New', handle: '@a' })).toBe(true);
    expect(same({ name: 'News', handle: '@a' }, { name: 'News', handle: '@b' })).toBe(false);
  });

  it('falls back to the whole name, ignoring case, accents and punctuation', () => {
    expect(same({ name: 'Café Rust!', handle: '@a' }, { name: 'cafe rust' })).toBe(true);
    expect(same({ name: 'Rust' }, { name: 'Rust Belt Cooking' })).toBe(false);
  });

  it('tells apart names made only of symbols, and never matches empty names', () => {
    expect(same({ name: '🎸' }, { name: '🎸' })).toBe(true);
    expect(same({ name: '🎸' }, { name: '🎹' })).toBe(false);
    expect(same({ name: '' }, { name: '' })).toBe(false);
  });
});

describe('createChannel', () => {
  it('trims the name and normalizes the handle', () => {
    expect(createChannel({ name: '  Jon Gjengset ', handle: 'JonHoo', rule: 'allow' }, newId))
      .toEqual({ id: 'new', name: 'Jon Gjengset', handle: '@jonhoo', rule: 'allow' });
  });

  it('treats a blank handle as none', () => {
    expect(createChannel({ name: 'Jon', handle: ' ', rule: 'block' }, newId).handle).toBeNull();
  });

  it('rejects a missing name, a malformed handle and an unknown rule', () => {
    expect(() => createChannel({ name: ' ', rule: 'allow' })).toThrow('A channel needs a name');
    expect(() => createChannel({ name: 'Jon', handle: 'a b', rule: 'allow' })).toThrow('"a b" is not a channel handle');
    expect(() => createChannel({ name: 'Jon', rule: 'mute' })).toThrow('Unknown channel rule: mute');
  });
});

describe('sanitizeChannels', () => {
  it('returns an empty list for anything but an array', () => {
    for (const junk of [undefined, null, 'x', {}, 3]) expect(sanitizeChannels(junk)).toEqual([]);
  });

  it('keeps valid entries as they are', () => expect(sanitizeChannels([jon, rusty])).toEqual([jon, rusty]));

  it('drops junk entries and malformed handles', () => {
    expect(sanitizeChannels([null, 'x', { name: ' ', rule: 'allow' }, { name: 'A', rule: 'mute' }, { ...jon, handle: 'a b' }]))
      .toEqual([{ ...jon, handle: null }]);
  });

  it('gives entries without an id one', () => {
    const [channel] = sanitizeChannels([{ name: 'A', rule: 'allow' }]);
    expect(channel.id).toEqual(expect.stringMatching(/.+/));
  });

  it('merges stored duplicates; the later rule wins', () => {
    expect(sanitizeChannels([jon, { ...jon, id: 'k', rule: 'block' }])).toEqual([{ ...jon, rule: 'block' }]);
  });

  it('does not discard stored channels beyond the limit', () => {
    const many = Array.from({ length: MAX_CHANNELS + 1 }, (_, i) => ({ id: `${i}`, name: `C${i}`, handle: null, rule: 'allow' }));
    expect(sanitizeChannels(many)).toHaveLength(MAX_CHANNELS + 1);
  });
});

describe('addChannel', () => {
  it('appends without changing the input, also when no channels are stored yet', () => {
    const before = Object.freeze({ enabled: true });
    expect(addChannel(before, { name: 'Jon', rule: 'allow' }, newId))
      .toEqual({ enabled: true, channels: [{ id: 'new', name: 'Jon', handle: null, rule: 'allow' }] });
  });

  it('moves a channel that is on the other list, keeping its id and handle', () => {
    expect(addChannel(settings(jon, rusty), { name: 'jon gjengset', rule: 'block' }).channels)
      .toEqual([{ ...jon, rule: 'block' }, rusty]);
  });

  it('adds a missing handle to an existing entry', () => {
    expect(addChannel(settings(rusty), { name: rusty.name, handle: '@letsgetrusty', rule: 'block' }).channels)
      .toEqual([{ ...rusty, handle: '@letsgetrusty' }]);
  });

  it('keeps namesakes with different handles apart', () => {
    const next = addChannel(settings(jon), { name: jon.name, handle: '@other', rule: 'block' }, newId);
    expect(next.channels).toEqual([jon, { id: 'new', name: jon.name, handle: '@other', rule: 'block' }]);
  });

  it('applies a name without a handle to every namesake', () => {
    const other = { ...jon, id: 'o', handle: '@other' };
    expect(addChannel(settings(jon, other), { name: jon.name, rule: 'block' }).channels.map((c) => c.rule)).toEqual(['block', 'block']);
  });

  it('rejects a channel already on that list', () => {
    expect(() => addChannel(settings(jon), { name: 'Jon Gjengset', rule: 'allow' })).toThrow('"Jon Gjengset" is already on this list');
  });

  it('stops at the limit but still moves existing channels', () => {
    const full = settings(...Array.from({ length: MAX_CHANNELS }, (_, i) => ({ id: `${i}`, name: `C${i}`, handle: null, rule: 'allow' })));
    expect(() => addChannel(full, { name: 'One more', rule: 'allow' })).toThrow(`You can list up to ${MAX_CHANNELS} channels`);
    expect(addChannel(full, { name: 'C0', rule: 'block' }).channels[0].rule).toBe('block');
  });
});

// "Ann" listed by name and "Bob" by handle turn out to be one channel once Ann's handle is known.
describe('entries that turn out to be the same channel', () => {
  const ann = { id: '1', name: 'Ann', handle: null, rule: 'allow' };
  const bob = { id: '2', name: 'Bob', handle: '@b', rule: 'allow' };

  it('become one when a channel is added', () => {
    const { channels } = addChannel({ channels: [ann, bob] }, { name: 'Ann', handle: '@b', rule: 'block' });
    expect(channels).toEqual([{ ...ann, handle: '@b', rule: 'block' }]);
  });

  it('become one when stored channels are read', () => {
    expect(sanitizeChannels([ann, bob, { id: '3', name: 'Ann', handle: '@b', rule: 'allow' }])).toEqual([{ ...ann, handle: '@b' }]);
  });

  it('stay apart when they have different handles', () => {
    const other = { ...ann, handle: '@ann' };
    const { channels } = addChannel({ channels: [other, { ...bob, name: 'Ann' }] }, { name: 'Ann', rule: 'block' });
    expect(channels.map((c) => c.handle)).toEqual(['@ann', '@b']);
  });
});

describe('moveChannel and removeChannel', () => {
  it('changes the rule of one channel', () => {
    expect(moveChannel(settings(jon, rusty), 'j', 'block').channels).toEqual([{ ...jon, rule: 'block' }, rusty]);
    expect(() => moveChannel(settings(jon), 'j', 'mute')).toThrow('Unknown channel rule: mute');
  });

  it('removes one channel', () => expect(removeChannel(settings(jon, rusty), 'j').channels).toEqual([rusty]));

  it('clears every entry for a channel, by handle or name', () => {
    expect(clearChannel(settings(jon, rusty), { name: 'Renamed', handle: '@jonhoo' }).channels).toEqual([rusty]);
    expect(clearChannel(settings(jon, rusty), { name: rusty.name, handle: '@letsgetrusty' }).channels).toEqual([jon]);
    expect(clearChannel(settings(jon), { name: jon.name, handle: '@other' }).channels).toEqual([jon]);
  });

  it('ignores unknown ids', () => {
    expect(moveChannel(settings(jon), 'x', 'block').channels).toEqual([jon]);
    expect(removeChannel(settings(jon), 'x').channels).toEqual([jon]);
  });
});
