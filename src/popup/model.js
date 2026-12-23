import { ChannelRules } from '../core/channelRules.js';
import { isPaused, remainingMinutes } from '../core/pause.js';

/** Derive all popup copy from settings + the active tab, so the view stays dumb. */
export function popupModel(settings, tab, now) {
  const mode = resolveMode(settings, now);
  return {
    mode,
    ...textFor(mode, settings, tab, now),
    count: tab ? tab.videos + tab.shelves : null,
    countLabel: countLabelFor(tab),
    revealLabel: tab?.revealed ? 'Hide again' : 'Show them',
    resumeLabel: resumeLabelFor(mode, settings, now),
    tips: tipsFor(settings, tab),
  };
}

function tipsFor(settings, tab) {
  return {
    settings: 'Open settings',
    focusSwitch: settings.enabled
      ? 'Focus is on. Click to show every video again'
      : 'Focus is off. Click to hide off-topic videos again',
    reveal: tab?.revealed ? 'Hide them again' : 'Show the hidden videos dimmed on this tab',
    pause: 'Turn focus off for a while. It comes back by itself; set the length in the settings',
    resume: 'Turn focus back on now',
    browse: 'Open the welcome page with all topic packs',
  };
}

const CHANNEL_RULE_OPTIONS = [
  {
    rule: 'allow',
    label: 'Always show',
    on: 'Videos of this channel always stay. Click to take it off the list',
    off: 'Always show videos of this channel, whatever your topics say',
  },
  {
    rule: 'block',
    label: 'Always hide',
    on: 'Videos of this channel are always hidden. Click to take it off the list',
    off: 'Always hide videos of this channel, whatever your topics say',
  },
];

/** Buttons for the channel of the video on the active tab; null when there is none. */
export function channelModel(settings, channel) {
  if (!channel) return null;
  const current = new ChannelRules(settings.channels).ruleFor({ channel: channel.name, handle: channel.handle });
  return {
    name: channel.name,
    options: CHANNEL_RULE_OPTIONS.map(({ rule, label, on, off }) => {
      const pressed = rule === current;
      return { rule, label, pressed, tip: pressed ? on : off };
    }),
  };
}

/** First-run must win over a pause (a new user can also pause the defaults), then pause over enabled. */
function resolveMode(settings, now) {
  if (settings.topics.length === 0) return 'firstrun';
  if (isPaused(settings, now)) return 'paused';
  if (settings.enabled) return 'on';
  return 'off';
}

function textFor(mode, settings, tab, now) {
  if (mode === 'firstrun') {
    const blocks = settings.channels?.some((c) => c.rule === 'block');
    return {
      title: 'What do you come to YouTube for?',
      subtitle:
        'Pick a topic to start. Videos about it stay in your feed; the rest is hidden. '
        + `Until then, only Shorts ${blocks ? 'and channels you always hide ' : ''}are hidden.`,
    };
  }
  if (mode === 'paused') {
    return { title: 'Focus paused', subtitle: 'Every video is visible until then.' };
  }
  if (mode === 'on') {
    const names = settings.topics
      .filter((topic) => topic.enabled === true)
      .map((topic) => topic.name);
    return {
      title: 'Focus is on',
      subtitle: names.length > 0 ? `Showing ${names.join(', ')}` : 'No active topics',
    };
  }
  return { title: 'Focus is off', subtitle: 'All recommendations are visible' };
}

function countLabelFor(tab) {
  if (!tab) return 'Open YouTube to start filtering';
  if (tab.revealed) return 'items shown dimmed on this tab';
  const parts = [];
  if (tab.videos > 0) {
    parts.push(tab.videos === 1 ? '1 video' : `${tab.videos} videos`);
  }
  if (tab.shelves > 0) {
    parts.push(tab.shelves === 1 ? '1 Shorts shelf' : `${tab.shelves} Shorts shelves`);
  }
  if (parts.length === 0) return 'nothing hidden on this page';
  return `items hidden: ${parts.join(', ')}`;
}

/** Only the pause mode offers a resume; 'tomorrow' reads as a clock time, not minutes. */
function resumeLabelFor(mode, settings, now) {
  if (mode !== 'paused') return null;
  if (settings.pauseLength === 'tomorrow') return 'Back on at 07:00';
  return `Back on in ${remainingMinutes(settings, now)} min`;
}
