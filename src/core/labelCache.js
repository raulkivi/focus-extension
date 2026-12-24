export const LABEL_CACHE_KEY = 'aiLabels';

const DAY_MS = 86400000;
// The range check comes before any arithmetic, so a clock outside it can never produce a bogus day number.
const CLOCK_MAX = 8.64e15;
const VALID_ID = /^[\w-]{11}$/;

const assertRange = (name, value, max) => {
  if (!Number.isInteger(value) || value < 1 || value > max) {
    throw new RangeError(`${name} must be an integer from 1 to ${max}`);
  }
};

const isValidId = (id) => typeof id === 'string' && VALID_ID.test(id);

const isPlainObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

// A stored value is trustworthy only as a [flag, day] pair whose day sits in the past.
const isValidEntry = (value, today) =>
  Array.isArray(value) &&
  value.length === 2 &&
  (value[0] === 1 || value[0] === 0) &&
  Number.isInteger(value[1]) &&
  value[1] >= 0 &&
  value[1] <= today;

/**
 * Remembers, per video id, whether YouTube labels the video as made with AI, in a storage area shared by tabs.
 * Entries expire: a label can arrive late, so a "not labelled" answer is kept only briefly.
 * Every method is safe to call with a broken clock or a failing storage: they do nothing rather than throw.
 */
export class LabelCache {
  #storage;
  #now;
  #maxEntries;
  #labelledDays;
  #unlabelledDays;
  #entries = new Map(); // video id → { flag, day }, in insertion order
  #changes = 0; // answers recorded by set
  #saved = 0; // value of #changes covered by the last successful save
  #clears = 0; // tells a load or save under way that its data was cleared meanwhile

  constructor({ storage, now, maxEntries = 3000, labelledDays = 90, unlabelledDays = 7 }) {
    assertRange('maxEntries', maxEntries, 100000);
    assertRange('labelledDays', labelledDays, 3650);
    assertRange('unlabelledDays', unlabelledDays, 3650);
    this.#storage = storage;
    this.#now = now;
    this.#maxEntries = maxEntries;
    this.#labelledDays = labelledDays;
    this.#unlabelledDays = unlabelledDays;
  }

  /** Today as a day number, or null while the clock cannot be trusted. */
  #today() {
    const value = this.#now();
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > CLOCK_MAX) return null;
    return Math.floor(value / DAY_MS);
  }

  // Exactly the limit days old is still fresh; one day more is expired.
  #isExpired(flag, day, today) {
    const limit = flag === 1 ? this.#labelledDays : this.#unlabelledDays;
    return today - day > limit;
  }

  /** Fill memory from storage without marking the cache as changed. */
  async load() {
    const today = this.#today();
    if (today === null) return;
    const clears = this.#clears;
    let result;
    try {
      result = await this.#storage.get(LABEL_CACHE_KEY);
    } catch {
      return;
    }
    if (clears !== this.#clears) return;
    const stored = isPlainObject(result) ? result[LABEL_CACHE_KEY] : undefined;
    if (!isPlainObject(stored)) return;
    for (const [id, value] of Object.entries(stored)) {
      if (!isValidId(id) || !isValidEntry(value, today)) continue;
      const [flag, day] = value;
      if (this.#isExpired(flag, day, today)) continue;
      const existing = this.#entries.get(id);
      // Memory already holds a check at least as recent; keep it.
      if (existing && existing.day >= day) continue;
      this.#entries.set(id, { flag, day });
    }
  }

  /** true or false for a known, fresh entry; undefined otherwise. Recomputes today, so expiry follows the clock. */
  get(videoId) {
    const today = this.#today();
    if (today === null || !isValidId(videoId)) return undefined;
    const entry = this.#entries.get(videoId);
    if (!entry) return undefined;
    if (!Number.isInteger(entry.day) || entry.day > today) return undefined;
    if (this.#isExpired(entry.flag, entry.day, today)) return undefined;
    return entry.flag === 1;
  }

  /** Record a fresh check. Only a valid id and a real boolean reach memory. */
  set(videoId, labelled) {
    const today = this.#today();
    if (today === null) return;
    if (!isValidId(videoId)) return;
    if (labelled !== true && labelled !== false) return;
    this.#entries.set(videoId, { flag: labelled ? 1 : 0, day: today });
    this.#changes += 1;
  }

  /**
   * Forget every answer, in memory and in storage. Never rejects.
   * Each tab that holds a cache must call it, or its next save would write its own answers back.
   */
  async clear() {
    this.#clears += 1;
    this.#entries = new Map();
    this.#saved = this.#changes;
    try {
      await this.#storage.remove(LABEL_CACHE_KEY);
    } catch { /* the next YouTube page or settings change tries again */ }
  }

  /** Write memory to storage, merged with whatever other tabs saved meanwhile. Never rejects. */
  async save() {
    if (this.#changes === this.#saved) return; // nothing changed since the last successful save: do not touch storage at all
    const today = this.#today();
    if (today === null) return; // the clock broke after the checks: there is no safe day to write
    const clears = this.#clears;
    let result;
    try {
      result = await this.#storage.get(LABEL_CACHE_KEY);
    } catch {
      return; // the changed mark stays, so a later save tries again
    }
    if (clears !== this.#clears) return;
    const stored = isPlainObject(result) ? result[LABEL_CACHE_KEY] : undefined;
    // Answers keep arriving while the write is under way; the snapshot tells them apart afterwards.
    const snapshot = new Map(this.#entries);
    const covered = this.#changes;
    const merged = new Map(snapshot);
    if (isPlainObject(stored)) {
      for (const [id, value] of Object.entries(stored)) {
        if (!isValidId(id) || !isValidEntry(value, today)) continue;
        const [flag, day] = value;
        if (this.#isExpired(flag, day, today)) continue;
        const mine = merged.get(id);
        // Another tab's newer check wins; on the same day this tab's memory wins.
        if (mine && mine.day >= day) continue;
        merged.set(id, { flag, day });
      }
    }
    // Newest day first; among equal days the later-inserted entry wins the cap.
    const kept = [];
    let index = 0;
    for (const [id, entry] of merged) {
      if (Number.isInteger(entry.day) && entry.day >= 0 && entry.day <= today && !this.#isExpired(entry.flag, entry.day, today)) {
        kept.push({ id, entry, index });
      }
      index += 1;
    }
    const survivors = kept.sort((a, b) => b.entry.day - a.entry.day || b.index - a.index).slice(0, this.#maxEntries);
    const object = {};
    for (const { id, entry } of survivors) object[id] = [entry.flag, entry.day];
    try {
      await this.#storage.set({ [LABEL_CACHE_KEY]: object });
    } catch {
      return; // the changed mark stays, so a later save tries again
    }
    if (clears !== this.#clears) return; // clear() removes what was just written
    const next = new Map(survivors.map(({ id, entry }) => [id, entry]));
    for (const [id, entry] of this.#entries) if (snapshot.get(id) !== entry) next.set(id, entry);
    this.#entries = next;
    this.#saved = covered;
  }
}