import { describe, it, expect } from 'vitest';
import { popupModel, channelModel } from '../../src/popup/model.js';

const MIN = 60_000;
const at = (y, m, d, h, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const NOW = at(2026, 10, 28, 12, 0);

// A base settings object that lands in 'on' mode, overridden per case.
const settings = (overrides = {}) => ({
  enabled: true,
  surfaces: {},
  topics: [
    { id: 't1', name: 'Gardening', keywords: ['plants'], enabled: true },
    { id: 't2', name: 'Woodworking', keywords: ['wood'], enabled: true },
  ],
  pausedUntil: null,
  pauseLength: '15m',
  focusBar: false,
  dimHidden: true,
  ...overrides,
});

const tab = (overrides = {}) => ({ videos: 0, shelves: 0, revealed: false, ...overrides });

describe('popupModel — mode precedence', () => {
  it('firstrun wins over enabled and paused', () => {
    const model = popupModel(
      settings({ topics: [], enabled: true, pausedUntil: NOW + 10 * MIN }),
      null,
      NOW,
    );
    expect(model.mode).toBe('firstrun');
  });

  it('an empty topics array is firstrun regardless of tab', () => {
    expect(popupModel(settings({ topics: [] }), tab({ videos: 3 }), NOW).mode).toBe('firstrun');
  });

  it('paused wins over enabled', () => {
    expect(popupModel(settings({ pausedUntil: NOW + 10 * MIN }), null, NOW).mode).toBe('paused');
  });

  it('on when enabled and not paused', () => {
    expect(popupModel(settings(), null, NOW).mode).toBe('on');
  });

  it('off when disabled and not paused', () => {
    expect(popupModel(settings({ enabled: false }), null, NOW).mode).toBe('off');
  });

  it('an expired pause is not paused mode', () => {
    expect(popupModel(settings({ pausedUntil: NOW }), null, NOW).mode).toBe('on');
  });
});

describe('popupModel — titles and subtitles', () => {
  it('firstrun copy', () => {
    const model = popupModel(settings({ topics: [] }), null, NOW);
    expect(model.title).toBe('What do you come to YouTube for?');
    expect(model.subtitle).toBe(
      'Pick a topic to start. Videos about it stay in your feed; the rest is hidden. Until then, only Shorts are hidden.',
    );
  });

  it('firstrun copy mentions blocked channels once there are any', () => {
    const channels = (rule) => [{ id: 'c', name: 'Bait', handle: null, rule }];
    const subtitle = (list) => popupModel(settings({ topics: [], channels: list }), null, NOW).subtitle;
    expect(subtitle(channels('block'))).toContain('Until then, only Shorts and channels you always hide are hidden.');
    expect(subtitle(channels('allow'))).toContain('Until then, only Shorts are hidden.');
  });

  it('paused copy', () => {
    const model = popupModel(settings({ pausedUntil: NOW + 10 * MIN }), null, NOW);
    expect(model.title).toBe('Focus paused');
    expect(model.subtitle).toBe('Every video is visible until then.');
  });

  it('on subtitle joins enabled topic names in order', () => {
    const model = popupModel(settings(), null, NOW);
    expect(model.title).toBe('Focus is on');
    expect(model.subtitle).toBe('Showing Gardening, Woodworking');
  });

  it('on subtitle skips disabled topics', () => {
    const model = popupModel(
      settings({
        topics: [
          { id: 't1', name: 'Gardening', keywords: [], enabled: false },
          { id: 't2', name: 'Woodworking', keywords: [], enabled: true },
        ],
      }),
      null,
      NOW,
    );
    expect(model.subtitle).toBe('Showing Woodworking');
  });

  it('on subtitle falls back when no topic is enabled', () => {
    const model = popupModel(
      settings({ topics: [{ id: 't1', name: 'Gardening', keywords: [], enabled: false }] }),
      null,
      NOW,
    );
    expect(model.subtitle).toBe('No active topics');
  });

  it('off copy', () => {
    const model = popupModel(settings({ enabled: false }), null, NOW);
    expect(model.title).toBe('Focus is off');
    expect(model.subtitle).toBe('All recommendations are visible');
  });
});

describe('popupModel — count', () => {
  it('null without an active YouTube tab', () => {
    expect(popupModel(settings(), null, NOW).count).toBe(null);
  });

  it('sums videos and shelves', () => {
    expect(popupModel(settings(), tab({ videos: 6, shelves: 1 }), NOW).count).toBe(7);
  });
});

describe('popupModel — countLabel', () => {
  it('prompts for YouTube when there is no tab', () => {
    expect(popupModel(settings(), null, NOW).countLabel).toBe('Open YouTube to start filtering');
  });

  it('describes dimmed items on a revealed tab', () => {
    expect(
      popupModel(settings(), tab({ videos: 4, shelves: 2, revealed: true }), NOW).countLabel,
    ).toBe('items shown dimmed on this tab');
  });

  it('joins non-zero parts for a hidden tab', () => {
    expect(popupModel(settings(), tab({ videos: 6, shelves: 1 }), NOW).countLabel).toBe(
      'items hidden: 6 videos, 1 Shorts shelf',
    );
  });

  it('pluralizes videos and shelves independently', () => {
    expect(popupModel(settings(), tab({ videos: 1, shelves: 2 }), NOW).countLabel).toBe(
      'items hidden: 1 video, 2 Shorts shelves',
    );
  });

  it('omits zero shelves', () => {
    expect(popupModel(settings(), tab({ videos: 3, shelves: 0 }), NOW).countLabel).toBe(
      'items hidden: 3 videos',
    );
  });

  it('omits zero videos', () => {
    expect(popupModel(settings(), tab({ videos: 0, shelves: 1 }), NOW).countLabel).toBe(
      'items hidden: 1 Shorts shelf',
    );
  });

  it('says nothing hidden when both counts are zero', () => {
    expect(popupModel(settings(), tab(), NOW).countLabel).toBe('nothing hidden on this page');
  });
});

describe('popupModel — revealLabel', () => {
  it('Hide again on a revealed tab', () => {
    expect(popupModel(settings(), tab({ revealed: true }), NOW).revealLabel).toBe('Hide again');
  });

  it('Show them on a hidden tab', () => {
    expect(popupModel(settings(), tab(), NOW).revealLabel).toBe('Show them');
  });

  it('Show them without a tab', () => {
    expect(popupModel(settings(), null, NOW).revealLabel).toBe('Show them');
  });
});

describe('popupModel — resumeLabel', () => {
  it('null unless mode is paused', () => {
    expect(popupModel(settings(), null, NOW).resumeLabel).toBe(null);
    expect(popupModel(settings({ enabled: false }), null, NOW).resumeLabel).toBe(null);
    expect(popupModel(settings({ topics: [] }), null, NOW).resumeLabel).toBe(null);
  });

  it('clock time for a tomorrow pause', () => {
    const model = popupModel(
      settings({ pausedUntil: at(2026, 10, 29, 7), pauseLength: 'tomorrow' }),
      null,
      NOW,
    );
    expect(model.mode).toBe('paused');
    expect(model.resumeLabel).toBe('Back on at 07:00');
  });

  it('minutes remaining for a timed pause', () => {
    expect(
      popupModel(settings({ pausedUntil: NOW + 15 * MIN, pauseLength: '15m' }), null, NOW)
        .resumeLabel,
    ).toBe('Back on in 15 min');
  });

  it('rounds sub-minute remainders up to 1', () => {
    expect(
      popupModel(settings({ pausedUntil: NOW + MIN / 2, pauseLength: '1h' }), null, NOW)
        .resumeLabel,
    ).toBe('Back on in 1 min');
  });
});

describe('channelModel', () => {
  const ALLOW_TIP = 'Always show videos of this channel, whatever your topics say';
  const ALLOWED_TIP = 'Videos of this channel always stay. Click to take it off the list';
  const BLOCK_TIP = 'Always hide videos of this channel, whatever your topics say';
  const BLOCKED_TIP = 'Videos of this channel are always hidden. Click to take it off the list';
  const channel = { name: 'Fireship', handle: '@fireship' };
  const listed = (rule) => ({ channels: [{ id: 'f', name: 'Fireship', handle: null, rule }] });

  it('is null when the tab shows no channel', () => {
    expect(channelModel(listed('allow'), null)).toBeNull();
  });

  it.each([
    ['unlisted', { channels: [] }, [false, false]],
    ['always shown', listed('allow'), [true, false]],
    ['always hidden', listed('block'), [false, true]],
  ])('offers both rules for a channel that is %s', (_name, s, [allow, block]) => {
    expect(channelModel(s, channel)).toEqual({
      name: 'Fireship',
      options: [
        { rule: 'allow', label: 'Always show', pressed: allow, tip: allow ? ALLOWED_TIP : ALLOW_TIP },
        { rule: 'block', label: 'Always hide', pressed: block, tip: block ? BLOCKED_TIP : BLOCK_TIP },
      ],
    });
  });
});

describe('popupModel — tips', () => {
  const tips = (s = settings(), t = null) => popupModel(s, t, NOW).tips;

  it('explains the settings, pause and resume buttons', () => {
    expect(tips()).toMatchObject({
      settings: 'Open settings',
      pause: 'Turn focus off for a while. It comes back by itself; set the length in the settings',
      resume: 'Turn focus back on now',
      browse: 'Open the welcome page with all topic packs',
    });
  });

  it('says what clicking the focus switch does', () => {
    expect(tips().focusSwitch).toBe('Focus is on. Click to show every video again');
    expect(tips(settings({ enabled: false })).focusSwitch).toBe('Focus is off. Click to hide off-topic videos again');
  });

  it('says what clicking the reveal button does', () => {
    expect(tips(settings(), tab()).reveal).toBe('Show the hidden videos dimmed on this tab');
    expect(tips(settings(), tab({ revealed: true })).reveal).toBe('Hide them again');
  });
});
