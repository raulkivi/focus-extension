import { packTip } from '../ui/tips.js';
import { TOPIC_PACKS } from '../core/packs.js';

/** Tooltip of a pick card; a topic the user typed has no starter keywords to promise. */
export function pickTip(name, picked) {
  if (picked) return `Remove ${name} from your picks`;
  return TOPIC_PACKS.some((p) => p.name === name) ? packTip(name) : `Add the topic ${name}`;
}

/** Tooltip of "Skip": what stays hidden without topics depends on what the user has already set. */
export function skipTip({ surfaces, channels }) {
  const hidden = [
    surfaces.shorts ? 'Shorts' : null,
    channels.some((c) => c.rule === 'block') ? 'channels you always hide' : null,
  ].filter(Boolean);
  const what = hidden.length ? `only ${hidden.join(' and ')} are hidden` : 'nothing is hidden';
  return `Close this page. Until you add a topic, ${what}`;
}
