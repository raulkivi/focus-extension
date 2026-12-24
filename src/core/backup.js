import { addChannel, sameChannel, sanitizeChannels } from './channels.js';
import { createTopic, sanitizeTopics } from './topics.js';

const BACKUP_APP = 'youtube-focus';
const BACKUP_VERSION = 1;

const isPlainObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Serialize topics and channels into a portable JSON backup (no ids, so imports never collide).
 * `channels` was added within version 1: older installs ignore it and still read the topics.
 */
export function exportBackup(settings) {
  const topics = settings.topics.map(({ name, keywords, enabled, humanOnly }) => ({ name, keywords, enabled, humanOnly }));
  const channels = settings.channels.map(({ name, handle, rule }) => ({ name, handle, rule }));
  return JSON.stringify({ app: BACKUP_APP, version: BACKUP_VERSION, topics, channels }, null, 2);
}

/**
 * Import a backup into existing settings: fresh ids; topics and channels already present are skipped.
 * `humanOnlyTopics` and `hiddenChannels` count, among the added ones, those with effects the user should hear about.
 */
export function importBackup(settings, text) {
  const backup = parseBackup(text);
  const topics = importTopics(settings, backup.topics);
  const channels = importChannels(topics.settings, backup.channels);
  return {
    settings: channels.settings,
    added: topics.added + channels.added,
    skipped: topics.skipped + channels.skipped,
    humanOnlyTopics: topics.humanOnly,
    hiddenChannels: channels.hidden,
  };
}

/** A listed channel keeps its current rule, whatever the backup says. */
function importChannels(settings, value) {
  const candidates = sanitizeChannels(value);
  const fresh = candidates.filter((c) => !settings.channels.some((existing) => sameChannel(existing, c)));
  return {
    settings: fresh.reduce((s, { name, handle, rule }) => addChannel(s, { name, handle, rule }), settings),
    added: fresh.length,
    skipped: candidates.length - fresh.length,
    hidden: fresh.filter((c) => c.rule === 'block').length,
  };
}

function importTopics(settings, value) {
  const existing = settings.topics ?? [];
  const candidates = sanitizeTopics(value);
  const added = [];
  let skipped = 0;
  const usedName = (name) => [...existing, ...added].some((t) => t.name.toLowerCase() === name.toLowerCase());
  for (const candidate of candidates) {
    if (usedName(candidate.name)) {
      skipped += 1;
      continue;
    }
    added.push(createTopic({
      name: candidate.name,
      keywords: candidate.keywords,
      enabled: candidate.enabled,
      humanOnly: candidate.humanOnly,
    }));
  }
  return {
    settings: { ...settings, topics: [...existing, ...added] },
    added: added.length,
    skipped,
    humanOnly: added.filter((t) => t.humanOnly).length,
  };
}

function parseBackup(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Not a Focus backup');
  }
  if (!isPlainObject(parsed) || parsed.app !== BACKUP_APP || parsed.version !== BACKUP_VERSION) {
    throw new Error('Not a Focus backup');
  }
  return parsed;
}
