import { describe, it, expect } from 'vitest';
import { videoLabel } from '../../src/core/videoLabel.js';

const topics = [{ id: 'r', name: 'Rust', keywords: ['tokio'], enabled: true }];

describe('videoLabel', () => {
  it.each([
    ['topic', 'Rust'],
    ['ai', 'Rust (AI)'],
    ['allowed', 'Channel you always show'],
    ['blocked', 'Channel you always hide'],
    ['no-match', 'No topic matches'],
    ['short', 'Short'],
    ['no-topics', null],
  ])('%s gives %s', (reason, text) => {
    expect(videoLabel({ reason, topicId: 'r' }, topics)).toBe(text);
  });

  it.each(['other', 'constructor', undefined])('gives no label for the unknown reason %s', (reason) => {
    expect(videoLabel({ reason }, topics)).toBe(null);
  });

  it.each(['topic', 'ai'])('gives no label when the topic of reason %s is missing', (reason) => {
    expect(videoLabel({ reason, topicId: 'gone' }, topics)).toBe(null);
  });
});
