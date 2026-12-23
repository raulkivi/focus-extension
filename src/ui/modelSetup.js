const POLL_MS = 3000;

const TEXT = {
  off: 'Off. Turn it on to check whether this computer can run it.',
  checking: 'Checking…',
  unsupported: 'Not available in this browser or on this computer. Keywords work as before.',
  downloadable: 'Not ready: Chrome must first download its AI model, which takes several GB. Until then, keywords work as before.',
  downloading: 'Chrome is downloading the model. Keywords work as before meanwhile.',
  ready: 'Ready. Reload open YouTube tabs to use it there.',
};

/**
 * State of the on-device model for the options page. It never looks at the model while the switch is off, and
 * downloads only when `download()` is called, which must happen in a click handler.
 * `model` is `{ state(), download(onProgress) }`; `onChange({ state, text, canDownload })` renders.
 */
export class ModelSetup {
  #model;
  #onChange;
  #setTimer;
  #clearTimer;
  #enabled = null;
  #timer = null;
  #run = 0; // a newer check, download or switch change makes older results stale

  constructor({ model, onChange, setTimer, clearTimer }) {
    this.#model = model;
    this.#onChange = onChange;
    this.#setTimer = setTimer;
    this.#clearTimer = clearTimer;
  }

  setEnabled(enabled) {
    if (enabled === this.#enabled) return;
    this.#enabled = enabled;
    if (enabled) {
      this.#show('checking');
      this.#check();
    } else {
      this.#begin();
      this.#show('off');
    }
  }

  async download() {
    const run = this.#begin();
    this.#show('downloading');
    try {
      await this.#model.download((fraction) => {
        if (run === this.#run) this.#show('downloading', `${TEXT.downloading} ${Math.floor(fraction * 100)}% done.`);
      });
    } catch (e) {
      if (run === this.#run) this.#show('failed', `The download did not finish: ${e.message}`);
      return;
    }
    if (run === this.#run) await this.#check();
  }

  async #check() {
    const run = this.#begin();
    const state = await this.#model.state();
    if (run !== this.#run) return;
    this.#show(state);
    if (state === 'downloading') this.#timer = this.#setTimer(() => this.#check(), POLL_MS);
  }

  #begin() {
    this.#clearTimer(this.#timer);
    this.#timer = null;
    this.#run += 1;
    return this.#run;
  }

  #show(state, text = TEXT[state]) {
    this.#onChange({ state, text, canDownload: state === 'downloadable' || state === 'failed' });
  }
}
