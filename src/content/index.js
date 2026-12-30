// Content-script entry point: wires the Chrome APIs to the FocusSession.
import { SettingsStore } from '../core/settings.js';
import { chromeLocalStorage, chromeSyncStorage } from '../core/chromeStorage.js';
import { createFocusPolicy } from '../core/focusPolicy.js';
import { AiFallback } from '../core/aiFallback.js';
import { AiLabels } from '../core/aiLabels.js';
import { LabelCache } from '../core/labelCache.js';
import { clearUnusedLabels } from '../core/labelRetention.js';
import { createLabelFetcher } from './aiLabelFetch.js';
import { CLASSIFY_PORT, classifyOverPort } from '../core/classifyPort.js';
import { FeedFilter } from './feedFilter.js';
import { AttributeHider } from './hider.js';
import { AttributeLabeler } from './labeler.js';
import { FocusSession } from './session.js';
import { debounce } from './debounce.js';
import { currentChannel } from './pageChannel.js';
import { FocusBar } from './focusBar.js';
import { popupModel } from '../popup/model.js';
import { pauseEnd, isPaused } from '../core/pause.js';

const store = new SettingsStore(chromeSyncStorage());
const hider = new AttributeHider(document);
// The model runs in the background worker; `schedule` rescans the page after each answer.
const ai = new AiFallback({
  classify: classifyOverPort(() => chrome.runtime.connect({ name: CLASSIFY_PORT })),
  onAnswer: () => schedule(),
});
// YouTube's "made with AI" labels, asked only for matches of a human-made only topic and remembered across reloads.
const labelCache = new LabelCache({ storage: chromeLocalStorage(), now: Date.now });
// Answers come in bursts; one write covers several of them.
const saveLabels = debounce(() => labelCache.save(), 1000, { maxWait: 5000 });
const labels = new AiLabels({
  // Wrapped, because `fetch` throws when called as another object's method.
  fetchLabel: createLabelFetcher({ fetch: (...args) => fetch(...args) }),
  cache: {
    get: (id) => labelCache.get(id),
    set: (id, labelled) => {
      labelCache.set(id, labelled);
      saveLabels();
    },
  },
  onAnswer: () => schedule(),
  setTimer: (fn, ms) => setTimeout(fn, ms),
  clearTimer: (handle) => clearTimeout(handle),
});
const filter = new FeedFilter({
  root: document,
  hider,
  labeler: new AttributeLabeler(document),
  // Called on every apply, with `enabled` already false during a pause.
  createPolicy: (settings) => {
    ai.configure(settings);
    labels.configure(settings);
    return createFocusPolicy(settings, ai, labels);
  },
});

let lastCount = 0;
let latestSettings = null;
let session;
let tickTimer = null;

const focusBar = new FocusBar(document, {
  onReveal: (revealed) => session.setRevealed(revealed),
  onPause: () => store.update((s) => ({ ...s, pausedUntil: pauseEnd(Date.now(), s.pauseLength) })),
  onResume: () => store.update((s) => ({ ...s, pausedUntil: null })),
  onDismiss: () => {},
});

// Mutations inside the bar's shadow root are invisible to the page observer, so this cannot loop back into a scan.
function renderBar() {
  if (!latestSettings) return;
  const now = Date.now();
  const state = session.state();
  focusBar.render({
    ...popupModel(latestSettings, state, now),
    focusBar: latestSettings.focusBar,
    pauseLength: latestSettings.pauseLength,
    revealed: state.revealed,
  });
  // Keep the "Back on in N min" copy fresh while paused; stop once the pause is over.
  clearInterval(tickTimer);
  tickTimer = isPaused(latestSettings, now) ? setInterval(renderBar, 30000) : null;
}
// Runs after every apply, including auto-resume, so the badge never goes stale.
session = new FocusSession({
  filter,
  hider,
  now: Date.now,
  setTimer: (fn, ms) => setTimeout(fn, ms),
  clearTimer: (handle) => clearTimeout(handle),
  onApplied: ({ videos, shelves }) => {
    renderBar();
    const count = videos + shelves;
    if (count === lastCount) return;
    lastCount = count;
    chrome.runtime.sendMessage({ type: 'hidden-count', count }).catch(() => {});
  },
});

function run() {
  if (latestSettings) session.apply(latestSettings, location.href);
}

const schedule = debounce(run, 150, { maxWait: 600 });

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (message?.type === 'get-tab-state') reply(session.state());
  if (message?.type === 'get-channel') reply(currentChannel(document, location.href));
  if (message?.type === 'set-reveal') {
    session.setRevealed(Boolean(message.revealed));
    reply({ ok: true });
  }
});

(async () => {
  // Before the settings, so no settings change can slip in between loading them and subscribing.
  await labelCache.load();
  latestSettings = await store.load();
  run();
  clearUnusedLabels(latestSettings, labelCache);
  store.subscribe((settings) => {
    latestSettings = settings;
    run(); // first, because it cancels the requests that would still add answers
    clearUnusedLabels(settings, labelCache);
  });
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  // YouTube is a single-page app; this fires after each in-app navigation.
  document.addEventListener('yt-navigate-finish', () => {
    ai.dropWaiting();
    labels.dropWaiting();
    schedule();
  });
})();
