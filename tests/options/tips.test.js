import { describe, it, expect } from 'vitest';
import {
  topicSwitchTip, deleteTopicTip, removeKeywordTip, humanOnlyTip, moveChannelTip, removeChannelTip, NAME_CHIP_TIP,
} from '../../src/options/tips.js';

describe('options tooltips', () => {
  it.each([
    [true, 'Rust is active. Click to pause this topic'],
    [false, 'Rust is paused. Click to make it active'],
  ])('topic switch, enabled=%s; human-made only has its own switch here', (enabled, expected) => {
    expect(topicSwitchTip({ name: 'Rust', enabled, humanOnly: true })).toBe(expected);
  });

  it('topic delete button', () => {
    expect(deleteTopicTip('Rust')).toBe('Delete the topic Rust and its keywords');
  });

  it('keyword remove button and name chip', () => {
    expect(removeKeywordTip('tokio')).toBe('Remove the keyword tokio');
    expect(NAME_CHIP_TIP).toBe('The topic name always counts as a keyword');
  });

  it.each([
    [true, 'On: videos of Rust that YouTube labels as made with AI are hidden'],
    [false, 'Off: AI-labelled videos of Rust are treated like any other'],
    [undefined, 'Off: AI-labelled videos of Rust are treated like any other'],
  ])('human-made only switch, on=%s', (humanOnly, expected) => {
    expect(humanOnlyTip({ name: 'Rust', humanOnly })).toBe(expected);
  });

  it.each([
    ['allow', 'Move Ferris to Always show'],
    ['block', 'Move Ferris to Always hide'],
  ])('button moving a channel to the %s list', (rule, expected) => {
    expect(moveChannelTip('Ferris', rule)).toBe(expected);
  });

  it('channel remove button', () => {
    expect(removeChannelTip('Ferris')).toBe('Take Ferris off the list; your topics decide again');
  });
});
