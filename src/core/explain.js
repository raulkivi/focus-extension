import { createFocusPolicy } from './focusPolicy.js';
import { normalizeText } from './text.js';

/**
 * Explain why a video is kept or hidden, using the same policy as the feed.
 * Returns null until there is a title; a topic match also names the topic and keyword, and says
 * whether the topic is human-only.
 */
export function explainVideo(settings, { title, channel = '' }) {
  if (normalizeText(title) === '') return null;
  const { keep, reason, topicId, keyword } = createFocusPolicy(settings).decide({ title, channel });
  if (reason !== 'topic') return { keep, reason };
  const { name, humanOnly } = settings.topics.find((t) => t.id === topicId);
  return { keep, reason, topicName: name, keyword, humanOnly: Boolean(humanOnly) };
}
