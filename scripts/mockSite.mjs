// Mock YouTube pages for the image scripts (screenshots.mjs, store-assets.mjs), and a Chromium with dist/ loaded.
// The pages are built from the test fixtures, so no real YouTube content or logo appears in any image.
import { chromium } from 'playwright';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as yt from '../tests/fixtures/youtube.js';

const VIDEOS = [
  ['Rust ownership explained in 12 minutes', 'Ferris Academy'],
  ['Top 10 funniest cat fails of the year', 'Daily Laughs'],
  ['Chess openings every beginner should know', 'Board Masters'],
  ['Celebrity gossip weekly roundup', 'Buzz Today'],
  ['Async Rust with Tokio: a gentle intro', 'Systems Weekly'],
  ['The perfect pasta in 15 minutes', 'Home Kitchen'],
  ['Football highlights: derby day', 'Sports Center'],
  ['Cargo workspaces for real projects', 'Ferris Academy'],
  ['Unboxing the newest phone', 'Gadget Garage'],
  ['Endgame technique you must master', 'Board Masters'],
  ['Morning yoga for focus', 'Calm Studio'],
  ['Build a CLI tool in Rust', 'Code Along'],
];

const FEED_CSS = `
  body { margin: 0; font: 14px/1.35 system-ui, sans-serif; background: #fff; color: #0f0f0f; }
  header { height: 52px; display: flex; align-items: center; gap: 10px; padding: 0 20px; border-bottom: 1px solid #eee; font-weight: 600; }
  header i { width: 26px; height: 18px; border-radius: 5px; background: #3f3cbb; }
  header span { color: #888; font-weight: 400; }
  #contents { display: grid; grid-template-columns: repeat(4, 1fr); gap: 22px 16px; padding: 20px; }
  ytd-rich-item-renderer a { color: inherit; text-decoration: none; }
  ytd-rich-grid-media::before { content: ''; display: block; aspect-ratio: 2 / 1; border-radius: 12px; margin-bottom: 8px; background: var(--thumb); }
  ytd-rich-item-renderer:nth-child(6n+1) { --thumb: linear-gradient(135deg, #f7971e, #ffd200); }
  ytd-rich-item-renderer:nth-child(6n+2) { --thumb: linear-gradient(135deg, #ee0979, #ff6a00); }
  ytd-rich-item-renderer:nth-child(6n+3) { --thumb: linear-gradient(135deg, #11998e, #38ef7d); }
  ytd-rich-item-renderer:nth-child(6n+4) { --thumb: linear-gradient(135deg, #8e2de2, #4a00e0); }
  ytd-rich-item-renderer:nth-child(6n+5) { --thumb: linear-gradient(135deg, #2193b0, #6dd5ed); }
  ytd-rich-item-renderer:nth-child(6n+6) { --thumb: linear-gradient(135deg, #cb356b, #bd3f32); }
  #video-title { display: block; font-weight: 600; }
  ytd-channel-name { color: #606060; font-size: 13px; }
  ytd-rich-section-renderer { grid-column: 1 / -1; }
  ytd-rich-shelf-renderer { display: flex; gap: 12px; align-items: center; font-weight: 600; }
  ytd-rich-shelf-renderer::before { content: 'Shorts'; }
  ytd-rich-shelf-renderer ytd-rich-item-renderer { width: 84px; font-size: 12px; }
  ytd-rich-shelf-renderer ytd-rich-grid-media::before { aspect-ratio: 9 / 16; --thumb: linear-gradient(160deg, #ff512f, #dd2476); }
  ytd-rich-shelf-renderer ytd-channel-name { display: none; }`;

const items = VIDEOS.map(([title, channel], i) => yt.richItem(title, channel, `/watch?v=demo${i}`));
items.push(yt.shortsShelf());
const FEED = `<!doctype html><html><head><title>Demo feed</title><style>${FEED_CSS}</style></head><body>
  <header><i></i>Demo feed <span>mock page with YouTube's markup</span></header>
  ${yt.homePage(items.join(''))}</body></html>`;

// A video page whose channel puts an on-topic word in every title: topics alone would keep it.
const WATCH_CSS = `
  body { margin: 0; font: 14px/1.35 system-ui, sans-serif; background: #fff; color: #0f0f0f; }
  header { height: 52px; display: flex; align-items: center; gap: 10px; padding: 0 20px; border-bottom: 1px solid #eee; font-weight: 600; }
  header i { width: 26px; height: 18px; border-radius: 5px; background: #3f3cbb; }
  header span { color: #888; font-weight: 400; }
  ytd-watch-flexy { display: grid; grid-template-columns: 1fr 330px; gap: 0 24px; padding: 20px; }
  .player { aspect-ratio: 16 / 9; border-radius: 12px; background: linear-gradient(135deg, #cb356b, #bd3f32); }
  ytd-watch-metadata { grid-column: 1; margin-top: 12px; font-size: 16px; font-weight: 600; }
  ytd-watch-metadata::before { content: 'RUST IS OVER?! (you will not believe this)'; display: block; font-size: 20px; margin-bottom: 8px; }
  ytd-watch-next-secondary-results-renderer { grid-column: 2; grid-row: 1 / span 2; display: grid; gap: 12px; align-content: start; }
  a { color: inherit; text-decoration: none; }
  yt-lockup-view-model { display: grid; grid-template-columns: 130px 1fr; gap: 0 10px; }
  yt-lockup-view-model > a { aspect-ratio: 16 / 9; border-radius: 8px; background: linear-gradient(135deg, #11998e, #38ef7d); }
  yt-lockup-view-model:nth-child(even) > a { background: linear-gradient(135deg, #f7971e, #ffd200); }
  h3 { margin: 0 0 4px; font-size: 14px; }
  .ytContentMetadataViewModelMetadataRow { color: #606060; font-size: 12px; }`;
export const LOUD = 'Hype Machine';
const SIDEBAR = [
  ['Rust ownership explained in 12 minutes', 'Ferris Academy'],
  ['Why EVERYONE is leaving Rust', LOUD],
  ['Async Rust with Tokio: a gentle intro', 'Systems Weekly'],
  ['I tried Rust for 24 HOURS', LOUD],
  ['Chess openings every beginner should know', 'Board Masters'],
  ['Build a CLI tool in Rust', 'Code Along'],
];
const WATCH = `<!doctype html><html><head><title>Demo video</title><style>${WATCH_CSS}</style></head><body>
  <header><i></i>Demo video <span>mock page with YouTube's markup</span></header>
  ${yt.watchPage(SIDEBAR.map(([title, channel]) => yt.lockupItemCamel(title, channel)).join(''), { name: LOUD, href: '/@hypemachine' })
    .replace('<ytd-watch-flexy>', '<ytd-watch-flexy><div class="player"></div>')}</body></html>`;

/**
 * Starts Chromium with dist/ loaded and `stored` in chrome.storage.sync, and serves the mock pages as www.youtube.com.
 * `ext(name)` is the URL of an extension page.
 */
export async function launchDemo(stored) {
  const extensionPath = path.resolve('dist');
  const context = await chromium.launchPersistentContext(mkdtempSync(path.join(tmpdir(), 'ytf-')), {
    headless: true,
    channel: 'chromium',
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
  });
  try {
    let [worker] = context.serviceWorkers();
    worker ??= await context.waitForEvent('serviceworker');
    const extId = new URL(worker.url()).host;
    await worker.evaluate((data) => chrome.storage.sync.set(data), stored);
    // The install-time welcome tab is not part of the images; the scripts drive their own copy.
    for (const page of context.pages()) if (page.url().endsWith('/welcome.html')) await page.close();
    await context.route('https://www.youtube.com/**', (route) => route.fulfill({
      contentType: 'text/html', body: new URL(route.request().url()).pathname === '/watch' ? WATCH : FEED,
    }));
    return { context, worker, ext: (name) => `chrome-extension://${extId}/${name}.html` };
  } catch (error) {
    await context.close();
    throw error;
  }
}

/** Screenshot as a data URL, for composing it into another page. */
export const shot = async (target, options = {}) => `data:image/png;base64,${(await target.screenshot(options)).toString('base64')}`;
export const pause = (page, ms = 400) => page.waitForTimeout(ms);
