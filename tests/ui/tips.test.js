import { describe, it, expect } from 'vitest';
import { topicTips, surfaceTip, packTip } from '../../src/ui/tips.js';

describe('topicTips', () => {
  const topic = (overrides) => ({ name: 'Rust', enabled: true, ...overrides });

  it.each([
    ['active', {}, 'Rust is active. Click to pause this topic'],
    ['paused', { enabled: false }, 'Rust is paused. Click to make it active'],
    ['active, human-made only', { humanOnly: true },
      'Rust is active. Click to pause this topic. Human-made only: videos labelled AI are hidden.'],
    ['paused, human-made only', { enabled: false, humanOnly: true },
      'Rust is paused. Click to make it active. Human-made only: videos labelled AI are hidden.'],
  ])('describes a topic that is %s', (_name, overrides, toggle) => {
    expect(topicTips(topic(overrides))).toEqual({ toggle, remove: 'Delete the topic Rust and its keywords' });
  });
});

describe('surfaceTip', () => {
  it.each([
    ['shorts', 'Hide Shorts', true, 'Shorts are hidden. Click to show them'],
    ['shorts', 'Hide Shorts', false, 'Shorts are shown. Click to hide them'],
    ['home', 'Home feed', true, 'Home feed is filtered. Click to stop filtering it'],
    ['search', 'Search', false, 'Search is not filtered. Click to filter it'],
  ])('%s (%s) on=%s', (name, label, on, expected) => {
    expect(surfaceTip(name, label, on)).toBe(expected);
  });
});

describe('packTip', () => {
  it('names the topic the button adds', () => {
    expect(packTip('Chess')).toBe('Add the topic Chess with its starter keywords');
  });
});
