import { defaultId } from './id.js';

/**
 * Topic model: { id, name, keywords: string[], enabled: boolean }.
 * The topic name is always used as a keyword too (see KeywordMatcher).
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

export function createTopic({ name, keywords = [], enabled = true }, makeId = defaultId) {
  const cleanName = String(name ?? '').trim();
  if (!cleanName) throw new Error('A topic needs a name');
  return { id: makeId(), name: cleanName, keywords: parseKeywords(keywords), enabled: enabled !== false };
}

/** Defensive parse of stored topics: drop junk, fill defaults, never throw. */
export function sanitizeTopics(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((t) => t && typeof t === 'object' && typeof t.name === 'string' && t.name.trim())
    .map((t) => ({
      id: String(t.id ?? defaultId()),
      name: t.name.trim(),
      keywords: Array.isArray(t.keywords) ? parseKeywords(t.keywords) : [],
      enabled: t.enabled !== false,
    }));
}
