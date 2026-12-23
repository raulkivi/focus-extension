// Shared e2e harness: one persistent Chromium context with dist/ loaded, fixture routing, settings helpers.
import { chromium } from 'playwright';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as yt from '../tests/fixtures/youtube.js';

export const RUST = { id: 'r', name: 'Rust', keywords: ['tokio'], enabled: true };
const BASE_SETTINGS = {
  enabled: true,
  surfaces: { home: true, search: true, watch: true, shorts: true },
  topics: [RUST],
  pausedUntil: null,
  pauseLength: '15m',
  focusBar: true,
  dimHidden: false,
  videoLabels: false,
  aiFallback: false,
};

// With the Rust topic: 2 videos stay, "Cat videos" and the Shorts shelf are hidden.
export const FEED_HTML = `<html><head></head><body>${yt.homePage(
  yt.richItem('Learn Rust') + yt.richItem('Cat videos') + yt.lockupItem('Tokio tips') + yt.reelShelf())}</body></html>`;

export async function launch() {
  const extensionPath = path.resolve('dist');
  const context = await chromium.launchPersistentContext(mkdtempSync(path.join(tmpdir(), 'ytf-')), {
    headless: true,
    // The default headless shell cannot load extensions; full Chromium's new headless mode can.
    channel: 'chromium',
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  });
  // Register before anything awaits so the install-time welcome tab cannot be missed.
  const seen = [];
  context.on('page', (p) => seen.push(p));
  let [worker] = context.serviceWorkers();
  worker ??= await context.waitForEvent('serviceworker');
  const failures = [];
  const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`); if (!ok) failures.push(name); };
  const getSettings = () => worker.evaluate(async () => (await chrome.storage.sync.get('settings')).settings);
  const getChannels = () => worker.evaluate(async () => (await chrome.storage.sync.get('channels')).channels ?? []);
  const setSettings = ({ channels = [], ...partial } = {}) =>
    worker.evaluate((data) => chrome.storage.sync.set(data), { settings: { ...BASE_SETTINGS, ...partial }, channels });
  const getLocal = (key) => worker.evaluate(async (k) => (await chrome.storage.local.get(k))[k], key);
  const clearLocal = () => worker.evaluate(() => chrome.storage.local.clear());
  await context.route('https://www.youtube.com/**', (route) => route.fulfill({ contentType: 'text/html', body: FEED_HTML }));

  /** Opens the fixture feed and waits until the content script has marked the off-topic items. */
  const openFeed = async ({ expectHidden = true } = {}) => {
    const page = await context.newPage();
    await page.goto('https://www.youtube.com/');
    if (expectHidden) await page.waitForSelector('[data-youtube-focus-hidden]', { state: 'attached' });
    return page;
  };
  /** Opens an extension page and fails the run on page errors. */
  const openExt = async (name) => {
    const page = await context.newPage();
    page.on('pageerror', (e) => check(`${name} page error: ${e.message}`, false));
    await page.goto(`chrome-extension://${new URL(worker.url()).host}/${name}.html`);
    return page;
  };
  return {
    context, worker, check, failures, getSettings, getChannels, setSettings, getLocal, clearLocal, openFeed, openExt,
    installPage: () => seen.find((p) => p.url().endsWith('/welcome.html')) ?? context.waitForEvent('page'),
    close: () => context.close(),
  };
}

/** Number of items of `selector` that take up layout space. */
export const visible = (page, selector) =>
  page.locator(selector).evaluateAll((els) => els.filter((e) => e.offsetParent !== null).length);
