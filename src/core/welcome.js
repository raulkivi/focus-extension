import { TOPIC_PACKS, applyPacks } from './packs.js';
import { addTopic } from './topicOps.js';

/** "Filter on" checkboxes of the welcome page; search starts off here. */
export const WELCOME_SURFACES = Object.freeze([
  Object.freeze({ surface: 'home', label: 'Home feed', on: true }),
  Object.freeze({ surface: 'watch', label: 'Up next beside videos', on: true }),
  Object.freeze({ surface: 'search', label: 'Search results', on: false }),
  Object.freeze({ surface: 'shorts', label: 'Hide Shorts', on: true }),
]);

const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

/** Select a typed topic: an existing pack name selects that pack, a new name becomes a custom pick. */
export function addCustomPick(state, raw) {
  const name = String(raw ?? '').trim();
  if (!name) return state;
  const pack = TOPIC_PACKS.find((p) => sameName(p.name, name));
  const known = pack?.name ?? state.custom.find((c) => sameName(c, name));
  if (known) {
    return state.picked.includes(known) ? state : { ...state, picked: [...state.picked, known] };
  }
  return { custom: [...state.custom, name], picked: [...state.picked, name] };
}

/** Settings after the welcome page: picked packs, custom topics (no keywords) and surfaces. */
export function applyWelcome(settings, { picked, surfaces }, makeId) {
  const packNames = new Set(TOPIC_PACKS.map((p) => p.name));
  let result = applyPacks(settings, picked.filter((n) => packNames.has(n)), makeId);
  for (const name of picked) {
    if (packNames.has(name) || result.topics.some((t) => sameName(t.name, name))) continue;
    result = addTopic(result, { name, keywords: [] }, makeId);
  }
  const order = (t) => picked.findIndex((n) => sameName(n, t.name));
  const existing = settings.topics.length;
  const added = result.topics.slice(existing).sort((a, b) => order(a) - order(b));
  return { ...result, topics: [...result.topics.slice(0, existing), ...added], surfaces: { ...result.surfaces, ...surfaces } };
}
