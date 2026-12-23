/**
 * Text normalization and phrase matching. Pure functions, no DOM or Chrome APIs.
 */

const DIACRITICS = /\p{M}+/gu;
// Keep letters, digits and the symbols that matter in tech names (c++, c#, f#).
const SEPARATORS = /[^\p{L}\p{N}+#]+/gu;
const WILDCARD = '*';

/** Lowercase, strip accents, turn punctuation into single spaces. */
export function normalizeText(value) {
  if (value == null) return '';
  return String(value)
    .normalize('NFD')
    .replace(DIACRITICS, '')
    .toLowerCase()
    .replace(SEPARATORS, ' ')
    .trim();
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Compile a user phrase into a whole-word RegExp over normalized text.
 * A trailing `*` makes the last word a prefix ("lesson*" matches "lessons").
 * Returns null for phrases that normalize to nothing.
 */
export function compilePhrase(phrase) {
  const raw = String(phrase ?? '').trim();
  const isPrefix = raw.endsWith(WILDCARD);
  const normalized = normalizeText(isPrefix ? raw.slice(0, -1) : raw);
  if (!normalized) return null;
  const body = escapeRegExp(normalized).replace(/ /g, '\\s+');
  const tail = isPrefix ? '\\S*' : '';
  return new RegExp(`(?:^|\\s)${body}${tail}(?=\\s|$)`, 'u');
}

/** True if `normalizedText` contains `phrase` as whole words. */
export function containsPhrase(normalizedText, phrase) {
  const re = compilePhrase(phrase);
  return re ? re.test(normalizedText) : false;
}
