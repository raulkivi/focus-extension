/** Unique id for a stored topic or channel. */
export function defaultId() {
  return globalThis.crypto?.randomUUID?.() ?? `t-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Text and numbers are the only stored values that are safe to turn into text: String({ toString: 1 }) throws. */
export const isTextLike = (value) => typeof value === 'string' || typeof value === 'number';

/** A stored id as text, or a new one when it is missing or junk. */
export const storedId = (value) => (isTextLike(value) ? String(value) : defaultId());
