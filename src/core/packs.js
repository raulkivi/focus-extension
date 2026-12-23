import { addTopic } from './topicOps.js';

const freezePack = (name, keywords) => Object.freeze({ name, keywords: Object.freeze(keywords) });

/** Ready-made topics offered on first run (popup and welcome page). */
export const TOPIC_PACKS = Object.freeze([
  freezePack('Rust programming', ['rust', 'cargo', 'tokio', 'borrow checker']),
  freezePack('Chess', ['openings', 'endgame', 'gambit*']),
  freezePack('Cooking', ['recipe*', 'baking', 'knife skills']),
  freezePack('Guitar', ['chords', 'fingerstyle', 'riff*']),
  freezePack('Fitness', ['workout*', 'mobility', 'strength']),
  freezePack('Photography', ['camera', 'lens*', 'lightroom']),
  freezePack('Machine learning', ['pytorch', 'transformer*', 'llm*']),
  freezePack('History', ['ancient', 'medieval', 'archaeolog*']),
]);

/** Add each named pack as a topic, skipping unknown names and duplicates; returns new settings. */
export function applyPacks(settings, names, makeId) {
  let result = settings;
  for (const name of names) {
    const pack = TOPIC_PACKS.find((p) => p.name === name);
    if (!pack) continue;
    if (result.topics.some((t) => t.name.toLowerCase() === pack.name.toLowerCase())) continue;
    result = addTopic(result, { name: pack.name, keywords: [...pack.keywords] }, makeId);
  }
  return result;
}
