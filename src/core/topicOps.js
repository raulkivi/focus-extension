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
export const setKeywords = (settings, id, keywords) =>
  mapTopic(settings, id, (t) => ({ ...t, keywords: parseKeywords(keywords) }));
export const toggleSurface = (settings, name) => ({
  ...settings,
  surfaces: { ...settings.surfaces, [name]: !settings.surfaces[name] },
});
