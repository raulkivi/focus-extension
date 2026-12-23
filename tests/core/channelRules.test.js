import { describe, it, expect } from 'vitest';
import { ChannelRules } from '../../src/core/channelRules.js';

const entry = (name, handle, rule) => ({ id: name + handle, name, handle, rule });
const rule = (entries, channel, handle = null) => new ChannelRules(entries).ruleFor({ channel, handle });

describe('ChannelRules', () => {
  it('returns null for unlisted channels and unreadable channel names', () => {
    expect(rule([entry('Jon', null, 'allow')], 'Someone')).toBeNull();
    expect(rule([entry('Jon', null, 'allow')], '')).toBeNull();
  });

  it('matches the whole name, ignoring case and accents', () => {
    expect(rule([entry('Café Rust', null, 'block')], 'cafe RUST')).toBe('block');
    expect(rule([entry('Rust', null, 'block')], 'Rust Belt Cooking')).toBeNull();
    expect(rule([entry('🎸', null, 'allow')], '🎸')).toBe('allow');
  });

  it('matches by handle after a rename', () => {
    expect(rule([entry('Old name', '@jon', 'allow')], 'New name', '@jon')).toBe('allow');
  });

  it('does not match a namesake with another handle', () => {
    expect(rule([entry('News', '@a', 'block')], 'News', '@b')).toBeNull();
  });

  it('falls back to the name when either side has no handle', () => {
    expect(rule([entry('News', '@a', 'block')], 'News')).toBe('block');
    expect(rule([entry('News', null, 'block')], 'News', '@b')).toBe('block');
  });

  it('prefers a handle match over a name match', () => {
    expect(rule([entry('News', null, 'block'), entry('Other', '@a', 'allow')], 'News', '@a')).toBe('allow');
  });

  it('blocks when namesakes disagree and the video shows no handle', () => {
    const list = [entry('News', '@a', 'block'), entry('News', '@b', 'allow')];
    expect(rule(list, 'News')).toBe('block');
    expect(rule([...list].reverse(), 'News')).toBe('block');
    expect(rule(list, 'News', '@b')).toBe('allow');
  });

  it('knows whether anything is blocked', () => {
    expect(new ChannelRules([]).hasBlocks).toBe(false);
    expect(new ChannelRules([entry('A', null, 'allow')]).hasBlocks).toBe(false);
    expect(new ChannelRules([entry('A', null, 'block')]).hasBlocks).toBe(true);
  });
});
