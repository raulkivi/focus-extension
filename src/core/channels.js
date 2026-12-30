import { defaultId, storedId } from './id.js';
import { normalizeText } from './text.js';

/**
 * Channel model: { id, name, handle: string | null, rule: 'allow' | 'block' }.
 * The name is required because YouTube's watch sidebar shows no handle.
 */

export const CHANNEL_RULES = Object.freeze(['allow', 'block']);
export const MAX_CHANNELS = 100;

const HANDLE = /^@?([\p{L}\p{M}\p{N}._·-]+)$/u;

/** Canonical lowercase `@handle`, or null when the input is not one. */
export function parseHandle(input) {
  if (typeof input !== 'string') return null;
  const match = HANDLE.exec(input.trim());
  return match ? `@${match[1].toLowerCase()}` : null;
}

// Names made only of symbols or emoji normalize to nothing, so compare those literally.
export const nameKey = (name) => normalizeText(name) || String(name ?? '').trim();

/** Same channel? Handles decide when both sides have one, else the whole name does. */
export function sameChannel(a, b) {
  if (a.handle && b.handle) return a.handle === b.handle;
  const key = nameKey(a.name);
  return key !== '' && key === nameKey(b.name);
}

function assertRule(rule) {
  if (!CHANNEL_RULES.includes(rule)) throw new Error(`Unknown channel rule: ${rule}`);
}

export function createChannel({ name, handle = null, rule }, makeId = defaultId) {
  const cleanName = String(name ?? '').trim();
  if (!cleanName) throw new Error('A channel needs a name');
  assertRule(rule);
  const rawHandle = String(handle ?? '').trim();
  const cleanHandle = parseHandle(rawHandle);
  if (rawHandle && !cleanHandle) throw new Error(`"${rawHandle}" is not a channel handle`);
  return { id: makeId(), name: cleanName, handle: cleanHandle, rule };
}

/**
 * Add `channel`, or give its rule (and handle, if missing) to the entries it already has.
 * A new handle can show that two entries are one channel; the first stays, so no channel is ever listed twice.
 */
function upsert(channels, channel) {
  if (!channels.some((c) => sameChannel(c, channel))) return [...channels, channel];
  return channels
    .map((c) => (sameChannel(c, channel) ? { ...c, handle: c.handle ?? channel.handle, rule: channel.rule } : c))
    .filter((c, i, list) => list.findIndex((other) => sameChannel(other, c)) === i);
}

/** Defensive parse of stored channels: drop junk, merge duplicates, never throw. */
export function sanitizeChannels(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((c) => c && typeof c === 'object' && typeof c.name === 'string' && c.name.trim() && CHANNEL_RULES.includes(c.rule))
    .map((c) => ({ id: storedId(c.id), name: c.name.trim(), handle: parseHandle(c.handle), rule: c.rule }))
    .reduce(upsert, []);
}

/** Pure settings transformations. Adding a channel that is on the other list moves it. */
export function addChannel(settings, input, makeId) {
  const channel = createChannel(input, makeId);
  const channels = settings.channels ?? [];
  const existing = channels.filter((c) => sameChannel(c, channel));
  if (!existing.length && channels.length >= MAX_CHANNELS) {
    throw new Error(`You can list up to ${MAX_CHANNELS} channels`);
  }
  const unchanged = (c) => c.rule === channel.rule && (c.handle || !channel.handle);
  if (existing.length && existing.every(unchanged)) throw new Error(`"${channel.name}" is already on this list`);
  return { ...settings, channels: upsert(channels, channel) };
}

export function moveChannel(settings, id, rule) {
  assertRule(rule);
  return { ...settings, channels: (settings.channels ?? []).map((c) => (c.id === id ? { ...c, rule } : c)) };
}

export const removeChannel = (settings, id) => ({
  ...settings,
  channels: (settings.channels ?? []).filter((c) => c.id !== id),
});

/** Take a channel off both lists, whichever way its entries identify it. */
export const clearChannel = (settings, channel) => ({
  ...settings,
  channels: (settings.channels ?? []).filter((c) => !sameChannel(c, channel)),
});
