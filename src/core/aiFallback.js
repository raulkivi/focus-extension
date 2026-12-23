const keyOf = ({ title, channel }) => JSON.stringify([title, channel]);

/**
 * Remembers which topic the AI gave to videos without a keyword match, and asks about new ones in the background.
 * `topicFor` answers at once, so scans stay synchronous: an unknown video has no topic until `onAnswer` calls for
 * a rescan. Each video is asked once per set of topics; a failure counts as "no topic", as without the AI.
 *
 * `classify({ topics, video }, signal)` resolves to a topic index or null. A rejection with `unavailable: true`,
 * or `maxFailures` rejections in a row, stops all asking until the switch is turned off and on or the page reloads.
 */
export class AiFallback {
  #classify;
  #onAnswer;
  #limits;
  #topics = [];
  #topicsKey = '[]';
  #active = false;
  #stopped = false;
  #failures = 0;
  #answers = new Map(); // video key → topic id or null
  #waiting = new Map(); // video key → video
  #running = null; // { key, abort }

  constructor({ classify, onAnswer, maxAnswers = 2000, maxQueued = 50, maxFailures = 3 }) {
    this.#classify = classify;
    this.#onAnswer = onAnswer;
    this.#limits = { maxAnswers, maxQueued, maxFailures };
  }

  /** `settings.enabled` must already be false during a pause. Safe to call on every scan. */
  configure(settings) {
    const topics = settings.topics.filter((t) => t.enabled).map(({ id, name, keywords }) => ({ id, name, keywords }));
    const topicsKey = JSON.stringify(topics);
    if (topicsKey !== this.#topicsKey) {
      this.#cancel();
      this.#answers.clear();
      this.#topics = topics;
      this.#topicsKey = topicsKey;
    }
    if (!settings.aiFallback) {
      this.#stopped = false;
      this.#failures = 0;
    }
    this.#active = Boolean(settings.enabled && settings.aiFallback && topics.length);
    if (!this.#active) this.#cancel();
  }

  /** Topic id if the AI assigned one, else null. Queues a video it does not know yet. */
  topicFor(video) {
    if (!this.#active) return null;
    const key = keyOf(video);
    const known = this.#answers.get(key);
    if (known !== undefined) return known;
    this.#enqueue(key, video);
    return null;
  }

  /** Forget videos that wait for their turn, for example after a navigation; the next scan queues the visible ones. */
  dropWaiting() {
    this.#waiting.clear();
  }

  #enqueue(key, { title, channel }) {
    if (this.#stopped || this.#running?.key === key || this.#waiting.has(key)) return;
    if (this.#waiting.size >= this.#limits.maxQueued) return;
    // A full memory stops the asking. Evicting instead would ask the same videos again on every scan of a long page.
    if (this.#answers.size + this.#waiting.size + (this.#running ? 1 : 0) >= this.#limits.maxAnswers) return;
    this.#waiting.set(key, { title, channel });
    this.#next();
  }

  async #next() {
    if (this.#running || this.#waiting.size === 0) return;
    const [key, video] = this.#waiting.entries().next().value;
    this.#waiting.delete(key);
    const run = { key, abort: new AbortController() };
    this.#running = run;
    const topics = this.#topics;
    let topicId = null;
    let error = null;
    try {
      const index = await this.#classify({ topics: topics.map(({ name, keywords }) => ({ name, keywords })), video }, run.abort.signal);
      topicId = topics[index]?.id ?? null;
    } catch (e) {
      error = e;
    }
    if (this.#running !== run) return; // cancelled meanwhile
    this.#running = null;
    this.#answers.set(key, topicId);
    this.#failures = error ? this.#failures + 1 : 0;
    if (error?.unavailable || this.#failures >= this.#limits.maxFailures) {
      this.#stopped = true;
      this.#waiting.clear();
    }
    this.#next();
    this.#onAnswer();
  }

  #cancel() {
    this.#waiting.clear();
    this.#running?.abort.abort();
    this.#running = null;
  }
}
