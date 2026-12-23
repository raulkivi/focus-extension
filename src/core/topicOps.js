import { createTopic, parseKeywords } from './topics.js';

/** Pure settings transformations used by the options and popup pages. */

export function addTopic(settings, input, makeId) {
  const topic = createTopic(input, makeId);
  if (settings.topics.some((t) => t.name.toLowerCase() === topic.name.toLowerCase())) {
    throw new Error(`Topic "${topic.name}" already exists`);
  }
  return { ...settings, topics: [...settings.topics, topic] };
}

const mapTopic = (settings, id, fn) => ({
  ...settings,
  topics: settings.topics.map((t) => (t.id === id ? fn(t) : t)),
});

export const removeTopic = (settings, id) => ({ ...settings, topics: settings.topics.filter((t) => t.id !== id) });
export const toggleTopic = (settings, id) => mapTopic(settings, id, (t) => ({ ...t, enabled: !t.enabled }));
export const toggleHumanOnly = (settings, id) => mapTopic(settings, id, (t) => ({ ...t, humanOnly: !t.humanOnly }));
export const setKeywords = (settings, id, keywords) =>
  mapTopic(settings, id, (t) => ({ ...t, keywords: parseKeywords(keywords) }));
export const toggleSurface = (settings, name) => ({
  ...settings,
  surfaces: { ...settings.surfaces, [name]: !settings.surfaces[name] },
});

export function restoreTopic(settings, topic, index) {
  // The popup may pass junk (null, arrays, partial objects); treat them as "no restore".
  if (typeof topic !== 'object' || topic === null || Array.isArray(topic)) {
    return { ...settings };
  }
  if (typeof topic.id !== 'string' || topic.id === '' || typeof topic.name !== 'string' || topic.name.trim() === '') {
    return { ...settings };
  }
  // The user may have recreated the topic meanwhile; never create a second copy.
  const name = topic.name.trim().toLowerCase();
  const duplicate = settings.topics.some((t) => t.id === topic.id || t.name.trim().toLowerCase() === name);
  if (duplicate) {
    return { ...settings };
  }
  const len = settings.topics.length;
  // Indices arrive from the UI and may be fractional or non-numeric; clamp by comparison only.
  let pos;
  if (Number.isInteger(index)) {
    pos = index < 0 ? 0 : index > len ? len : index;
  } else if (typeof index === 'number' && index > len) {
    pos = len;
  } else if (typeof index === 'number' && index < 0) {
    pos = 0;
  } else {
    pos = len;
  }
  return {
    ...settings,
    topics: [...settings.topics.slice(0, pos), { ...topic }, ...settings.topics.slice(pos)],
  };
}
