import { describe, it, expect } from 'vitest';
import { titleVerdict } from '../../src/ui/titleVerdict.js';

const settings = { channels: [
  { id: 'a', name: 'Jon', handle: null, rule: 'allow' }, { id: 'b', name: 'Bait', handle: null, rule: 'block' },
], topics: [{ id: '1', name: 'Rust', keywords: ['cargo'], enabled: true }] };

describe('titleVerdict', () => {
  it('prompts for a title when empty', () => {
    expect(titleVerdict(settings, { title: '  ' })).toEqual({ state: 'empty', title: 'Type a title', detail: 'The result appears here.' });
  });
  it('explains a kept title', () => {
    expect(titleVerdict(settings, { title: 'Cargo tips' })).toEqual({
      state: 'kept', title: 'Stays in your feed', detail: 'Matches Rust through the keyword “cargo”.',
    });
  });
  it('warns that a human-only topic may still hide the video', () => {
    const human = { ...settings, topics: [{ ...settings.topics[0], humanOnly: true }] };
    expect(titleVerdict(human, { title: 'Cargo tips' })).toEqual({
      state: 'kept', title: 'Stays in your feed',
      detail: 'Matches Rust through the keyword “cargo”. Hidden if YouTube labels the video as made with AI.',
    });
  });
  it('explains a hidden title', () => {
    expect(titleVerdict(settings, { title: 'Cat fails' })).toEqual({
      state: 'hidden', title: 'Hidden', detail: 'No active topic matches. Add a keyword if this should stay.',
    });
  });
  it('says that the AI may still keep a title without a match, and only that', () => {
    const ai = { ...settings, aiFallback: true };
    expect(titleVerdict(ai, { title: 'Cat fails' })).toEqual({
      state: 'hidden', title: 'Hidden, unless the AI keeps it',
      detail: 'No active topic matches by keyword. If the on-device AI is ready, it checks the video and may keep it.',
    });
    for (const video of [{ title: 'Cargo tips' }, { title: 'Cargo tips', channel: 'Bait' }, { title: 'Cat fails', channel: 'Jon' }]) {
      expect(titleVerdict(ai, video)).toEqual(titleVerdict(settings, video));
    }
  });
  it('explains channel rules', () => {
    expect(titleVerdict(settings, { title: 'Cat fails', channel: 'Jon' })).toEqual({
      state: 'kept', title: 'Stays in your feed', detail: 'You always show this channel.',
    });
    expect(titleVerdict(settings, { title: 'Cargo tips', channel: 'Bait' })).toEqual({
      state: 'hidden', title: 'Hidden', detail: 'You always hide this channel.',
    });
  });
  it('says so when no topic is active', () => {
    expect(titleVerdict({ topics: [], channels: [] }, { title: 'Cat fails' })).toEqual({
      state: 'kept', title: 'Stays in your feed', detail: 'No topic is active, so only channels you always hide are filtered.',
    });
  });
});
