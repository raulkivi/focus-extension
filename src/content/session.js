import { isFiltering, isPaused } from '../core/pause.js';

// setTimeout treats longer delays as 0; an early fire just re-applies and schedules the rest.
const MAX_DELAY = 2 ** 31 - 1;

/**
 * Per-tab focus state: applies settings to the filter, owns pause auto-resume and the
 * temporary "reveal" override. Collaborators are injected so it stays free of `chrome.*`.
 */
export class FocusSession {
  #filter;
  #hider;
  #now;
  #setTimer;
  #clearTimer;
  #onApplied;
  #settings = null;
  #url = null;
  #timer = null;
  #revealed = false;
  #counts = { videos: 0, shelves: 0 };

  constructor({ filter, hider, now, setTimer, clearTimer, onApplied = () => {} }) {
    this.#filter = filter;
    this.#hider = hider;
    this.#now = now;
    this.#setTimer = setTimer;
    this.#clearTimer = clearTimer;
    this.#onApplied = onApplied;
  }

  apply(settings, url) {
    this.#settings = settings;
    this.#url = url;
    // At most one pending resume timer, whatever the settings now say.
    if (this.#timer !== null) this.#clearTimer(this.#timer);
    this.#timer = null;

    const now = this.#now();
    const paused = isPaused(settings, now);
    // A pause cancels a pending reveal: when it ends, items go back to hidden, not dim.
    if (paused) this.#revealed = false;
    this.#filter.setSettings({ ...settings, enabled: isFiltering(settings, now) });
    this.#hider.setMode(this.#revealed || settings.dimHidden ? 'dim' : 'hide');
    this.#counts = this.#filter.scan(url);

    if (paused) {
      this.#timer = this.#setTimer(() => {
        this.#timer = null;
        this.apply(this.#settings, this.#url);
      }, Math.min(settings.pausedUntil - now, MAX_DELAY));
    }
    const state = this.state();
    this.#onApplied(state);
    return state;
  }

  setRevealed(revealed) {
    this.#revealed = revealed;
    if (this.#settings) this.apply(this.#settings, this.#url);
    return this.state();
  }

  state() {
    return { videos: this.#counts.videos, shelves: this.#counts.shelves, revealed: this.#revealed };
  }
}
