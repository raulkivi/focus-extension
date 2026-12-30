import { defaultId, isTextLike, storedId } from './id.js';

/**
 * Topic model: { id, name, keywords: string[], enabled: boolean, humanOnly: boolean }.
 * The topic name is always used as a keyword too (see KeywordMatcher).
 * A humanOnly topic keeps no video that YouTube labels as made with AI (see docs/human-only.md).
 */

/** Split a comma/newline separated string (or array) into unique lowercase keywords. */
export function parseKeywords(input) {
  const parts = Array.isArray(input) ? input : String(input ?? '').split(/[,\n]/);
  const seen = new Set();
  for (const part of parts) {
    const k = String(part).trim().toLowerCase();
    if (k) seen.add(k);
  }
  return [...seen];
}

export function createTopic({ name, keywords = [], enabled = true, humanOnly = false }, makeId = defaultId) {
  const cleanName = String(name ?? '').trim();
  if (!cleanName) throw new Error('A topic needs a name');
  // Only the literal boolean true counts; strings like 'true' or 1 are junk.
  return { id: makeId(), name: cleanName, keywords: parseKeywords(keywords), enabled: enabled !== false, humanOnly: humanOnly === true };
}

/** Defensive parse of stored topics: drop junk, fill defaults, never throw. */
export function sanitizeTopics(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((t) => t && typeof t === 'object' && typeof t.name === 'string' && t.name.trim())
    .map((t) => ({
      id: storedId(t.id),
      name: t.name.trim(),
      keywords: Array.isArray(t.keywords) ? parseKeywords(t.keywords.filter(isTextLike)) : [],
      enabled: t.enabled !== false,
      humanOnly: t.humanOnly === true,
    }));
}
