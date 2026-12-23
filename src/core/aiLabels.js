const NO_CACHE = { get: () => undefined, set: () => {} };

const assertInRange = (name, value, max) => {
  if (!Number.isInteger(value) || value < 1 || value > max) {
    throw new RangeError(`${name} must be an integer from 1 to ${max}`);
  }
};

/**
 * Knows which videos YouTube labels as made with AI, for topics marked "human-made only".
 * `isLabelled` answers at once, so scans stay synchronous: an unknown video gives null until `onAnswer` calls for
 * a rescan. A failed request counts as "not labelled" until the page reloads.
 *
 * `fetchLabel(videoId, signal)` resolves to a boolean. A rejection with `unavailable: true`, or `maxFailures`
 * rejections in a row, stops all asking until the feature is turned off and on or the page reloads.
 */
export class AiLabels {
  #fetchLabel;
  #cache;
  #onAnswer;
  #limits;
  #active = false;
  #stopped = false;
  #failures = 0;
  #failed = new Set(); // video ids
  #waiting = new Set(); // video ids, oldest first
  #running = new Map(); // video id → AbortController
  #refused = false; // a video found the queue full since it last had room

  constructor({ fetchLabel, cache = NO_CACHE, onAnswer, concurrency = 2, maxQueued = 60, maxFailures = 3, maxRemembered = 2000 }) {
    assertInRange('concurrency', concurrency, 8);
    assertInRange('maxQueued', maxQueued, 1000);
    assertInRange('maxFailures', maxFailures, 100);
    assertInRange('maxRemembered', maxRemembered, 100000);
    this.#fetchLabel = fetchLabel;
    this.#cache = cache;
    this.#onAnswer = onAnswer;
    this.#limits = { concurrency, maxQueued, maxFailures, maxRemembered };
  }

  /** `settings.enabled` must already be false during a pause. Safe to call on every scan. */
  configure(settings) {
    this.#active = Boolean(settings.enabled && settings.topics.some((t) => t.enabled && t.humanOnly === true));
    if (!this.#active) this.#reset();
  }

  /** Whether the video carries the label, or null while that is not known. Queues a video it does not know yet. */
  isLabelled(video) {
    const id = video.videoId;
    if (!this.#active || typeof id !== 'string' || !id) return null;
    const cached = this.#cache.get(id);
    if (typeof cached === 'boolean') return cached;
    if (this.#failed.has(id)) return false;
    this.#enqueue(id);
    return null;
  }

  /** Forget videos that wait for their turn, for example after a navigation; the next scan queues the visible ones. */
  dropWaiting() {
    this.#waiting.clear();
    this.#refused = false;
  }

  #enqueue(id) {
    if (this.#stopped || this.#running.has(id) || this.#waiting.has(id)) return;
    if (this.#waiting.size >= this.#limits.maxQueued) {
      this.#refused = true;
      return;
    }
    this.#waiting.add(id);
    this.#startWaiting();
  }

  #startWaiting() {
    for (const id of this.#waiting) {
      if (this.#running.size >= this.#limits.concurrency) return;
      this.#waiting.delete(id);
      this.#ask(id);
    }
  }

  async #ask(id) {
    const abort = new AbortController();
    this.#running.set(id, abort);
    let labelled = false;
    let error = null;
    try {
      labelled = await this.#fetchLabel(id, abort.signal);
    } catch (e) {
      error = e ?? new Error('request failed');
    }
    // An aborted request may settle late, even after the same video has been asked again.
    if (abort.signal.aborted) return;
    this.#running.delete(id);
    if (error) this.#recordFailure(id, error);
    else this.#recordAnswer(id, labelled);
    this.#startWaiting();
    // Only a label changes what the page shows. Refused videos are queued by a scan, and a quiet page has none.
    const room = this.#refused && this.#waiting.size < this.#limits.maxQueued && !this.#stopped;
    if (room) this.#refused = false;
    if ((!error && labelled) || room) this.#onAnswer();
  }

  #recordAnswer(id, labelled) {
    this.#failures = 0;
    this.#cache.set(id, labelled);
  }

  #recordFailure(id, error) {
    // A full memory is not evicted: a forgotten failure is merely asked again.
    if (this.#failed.size < this.#limits.maxRemembered) this.#failed.add(id);
    this.#failures += 1;
    if (error.unavailable || this.#failures >= this.#limits.maxFailures) {
      this.#stopped = true;
      this.#waiting.clear();
    }
  }

  #reset() {
    this.#waiting.clear();
    this.#refused = false;
    for (const abort of this.#running.values()) abort.abort();
    this.#running.clear();
    this.#stopped = false;
    this.#failures = 0;
  }
}
