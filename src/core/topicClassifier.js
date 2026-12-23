import { MODEL_OPTIONS, modelState } from './aiModel.js';
import { answerSchema, parseAnswer, systemPrompt, videoPrompt } from './aiPrompt.js';

// Below Chrome's 30 s limit for an idle service worker, so a hanging prompt ends here and not with the worker.
export const TIMEOUT_MS = 25000;
export const IDLE_MS = 10000;

const isText = (value) => typeof value === 'string';

function isRequest(r) {
  return Array.isArray(r?.topics) && r.topics.length > 0
    && r.topics.every((t) => isText(t?.name) && Array.isArray(t.keywords) && t.keywords.every(isText))
    && isText(r.video?.title) && isText(r.video?.channel);
}

/**
 * Asks the on-device model which topic a video belongs to, one video at a time.
 * Every video gets its own clone of a base session that knows only the topics, so no title can influence the next.
 * `getModel` returns the global `LanguageModel` or undefined; timers are injected.
 */
export class TopicClassifier {
  #getModel;
  #setTimer;
  #clearTimer;
  #tail = Promise.resolve();
  #waiting = 0;
  #base = null; // { key, session }
  #idleTimer = null;

  constructor({ getModel, setTimer, clearTimer }) {
    this.#getModel = getModel;
    this.#setTimer = setTimer;
    this.#clearTimer = clearTimer;
  }

  /**
   * @param {{topics: {name: string, keywords: string[]}[], video: {title: string, channel: string}}} request
   * @returns {Promise<number|null>} topic index or null. Rejects with `unavailable: true` when the model is not ready.
   */
  classify(request, signal) {
    if (!isRequest(request)) return Promise.reject(new Error('Invalid request'));
    this.#clearTimer(this.#idleTimer);
    this.#waiting += 1;
    const result = this.#tail.then(() => this.#run(request, signal));
    this.#tail = result.catch(() => {}).then(() => {
      this.#waiting -= 1;
      if (this.#waiting === 0) this.#idleTimer = this.#setTimer(() => this.#dropBase(), IDLE_MS);
    });
    return result;
  }

  async #run(request, signal) {
    if (signal?.aborted) throw new Error('Cancelled');
    const abort = new AbortController();
    let stop;
    // Raced against the model, which may be slow to honour the signal or ignore it.
    const stopped = new Promise((_, reject) => {
      stop = (message) => { reject(new Error(message)); abort.abort(); };
    });
    const cancel = () => stop('Cancelled');
    signal?.addEventListener('abort', cancel);
    const timer = this.#setTimer(() => stop('Timed out'), TIMEOUT_MS);
    try {
      return await Promise.race([this.#ask(request, abort.signal), stopped]);
    } catch (e) {
      this.#dropBase();
      throw e;
    } finally {
      this.#clearTimer(timer);
      signal?.removeEventListener('abort', cancel);
    }
  }

  async #ask({ topics, video }, signal) {
    const base = await this.#baseFor(topics, signal);
    const session = await openSession(() => base.clone({ signal }), signal);
    try {
      const raw = await session.prompt(videoPrompt(video), { responseConstraint: answerSchema(topics.length), signal });
      return parseAnswer(raw, topics.length);
    } finally {
      session.destroy();
    }
  }

  async #baseFor(topics, signal) {
    const key = JSON.stringify(topics);
    if (this.#base?.key === key) return this.#base.session;
    this.#dropBase();
    const api = this.#getModel();
    // In a service worker create() needs no user click, so on any other state it could start a download.
    if ((await modelState(api)) !== 'ready') throw Object.assign(new Error('Model not ready'), { unavailable: true });
    const session = await openSession(() => api.create({
      ...MODEL_OPTIONS, initialPrompts: [{ role: 'system', content: systemPrompt(topics) }], signal,
    }), signal);
    this.#base = { key, session };
    return session;
  }

  #dropBase() {
    this.#base?.session.destroy();
    this.#base = null;
  }
}

/** Opens a session that is destroyed when the request is stopped, even if that happens while it is still opening. */
async function openSession(open, signal) {
  signal.throwIfAborted();
  const session = await open();
  if (signal.aborted) session.destroy();
  signal.throwIfAborted();
  signal.addEventListener('abort', () => session.destroy(), { once: true });
  return session;
}
