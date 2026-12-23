const TEXTS = new Map([
  ['allowed', 'Channel you always show'],
  ['blocked', 'Channel you always hide'],
  ['no-match', 'No topic matches'],
  ['short', 'Short'],
  ['ai-made', 'Labelled AI'],
]);

// Reasons that name a topic. An AI pick is marked, because it can be wrong and no keyword explains it.
const TOPIC_TEXTS = new Map([
  ['topic', (name) => name],
  ['ai', (name) => `${name} (AI)`],
]);

/** Short label for a filter decision, or null when there is nothing to say (no active topic, unknown reason). */
export function videoLabel({ reason, topicId }, topics) {
  const topicText = TOPIC_TEXTS.get(reason);
  if (!topicText) return TEXTS.get(reason) ?? null;
  const topic = topics.find((t) => t.id === topicId);
  return topic ? topicText(topic.name) : null;
}
