// Renders the Chrome Web Store images into docs/store/images/: 1280x800 screenshots, the 440x280 small promo
// tile and the 1400x560 marquee. Run with `npm run store-assets`. Uses the mock pages in mockSite.mjs, so no
// real YouTube content or logo appears. docs/store/listing.md describes each image.
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { applyPacks } from '../src/core/packs.js';
import { DEFAULT_SETTINGS } from '../src/core/settings.js';
import { LOUD, launchDemo, pause, shot } from './mockSite.mjs';

const OUT = path.resolve('docs/store/images');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const WIDTH = 1280;
const CAPTION = 80;
const PAGE = 800 - CAPTION;
const PANEL = 400;
const OPTIONS_ZOOM = 1.3;
const icon = readFileSync('assets/icon.svg', 'utf8');
const { channels: _channels, ...settings } = applyPacks(DEFAULT_SETTINGS, ['Rust programming', 'Chess']);

const { context, worker, ext } = await launchDemo({ settings, channels: [] });

try {
  const stage = await context.newPage();
  const render = async (name, width, height, html) => {
    await stage.setViewportSize({ width, height });
    await stage.setContent(`<!doctype html><style>
      body { margin: 0; width: ${width}px; height: ${height}px; overflow: hidden; font-family: system-ui, sans-serif; }
      img { display: block; }
    </style>${html}`);
    await stage.bringToFront();
    await stage.screenshot({ path: path.join(OUT, name) });
  };

  /** A caption above an edge-to-edge page, with the popup beside it if there is one. */
  const screenshot = (name, caption, page, popup) => render(name, WIDTH, 800, `<style>
      .cap { box-sizing: border-box; height: ${CAPTION}px; padding: 0 32px; display: flex; align-items: center; background: #3f3cbb; color: #fff; font-size: 28px; font-weight: 600; }
      .row { display: flex; height: ${PAGE}px; }
      .panel { box-sizing: border-box; width: ${PANEL}px; padding: 10px 19px; background: #dcdbec; border-left: 1px solid #cfcde4; }
      .panel img { width: 360px; border-radius: 10px; box-shadow: 0 4px 18px #0003; }
    </style><div class="cap">${caption}</div>
    <div class="row"><img src="${page}">${popup ? `<div class="panel"><img src="${popup}"></div>` : ''}</div>`);

  const openPage = async (url, width) => {
    const page = await context.newPage();
    await page.setViewportSize({ width, height: PAGE });
    await page.goto(url);
    return page;
  };

  const feed = await openPage('https://www.youtube.com/', WIDTH - PANEL);
  await feed.waitForSelector('[data-youtube-focus-bar] .bar');
  const popup = await openPage(ext('popup'), 360);
  // The popup reads the counts from the active tab, so put the feed in front before it loads.
  const refreshPopup = async () => {
    await feed.bringToFront();
    await popup.goto(ext('popup'));
    await popup.waitForSelector('.reveal');
    await pause(popup);
  };
  const feedShot = async (name, caption) => {
    await refreshPopup();
    await feed.addStyleTag({ content: 'header span { display: none; }' });
    await pause(feed, 600);
    await screenshot(name, caption, await shot(feed), await shot(popup.locator('body')));
  };

  const setLabels = (videoLabels) => worker.evaluate(async (on) => {
    const { settings: stored } = await chrome.storage.sync.get('settings');
    await chrome.storage.sync.set({ settings: { ...stored, videoLabels: on } });
  }, videoLabels);

  await feedShot('screenshot-1-feed.png', 'Only videos about your topics stay in the feed');

  await feed.bringToFront();
  await popup.click('.reveal');
  await popup.waitForSelector('.reveal >> text=Hide again');
  await setLabels(true);
  await feed.waitForSelector('[data-youtube-focus-label]', { state: 'attached' });
  await feedShot('screenshot-2-show-them.png', 'Bring hidden videos back dimmed, with optional labels that say why');
  await setLabels(false);

  await feed.goto('https://www.youtube.com/watch?v=demo');
  await feed.waitForSelector('yt-lockup-view-model');
  await refreshPopup();
  await popup.click('.this-channel >> text=Always hide');
  await popup.waitForSelector('.this-channel [aria-pressed="true"]');
  await feedShot('screenshot-3-channel.png', 'Always show or always hide a channel, whatever its titles say');

  await worker.evaluate(async (loud) => {
    const { channels } = await chrome.storage.sync.get('channels');
    if (!channels.some((c) => c.name === loud && c.rule === 'block')) throw new Error('The popup did not list the channel');
  }, LOUD);

  // The store shows screenshots at 640x400, so the options page is drawn enlarged, and only its topics part.
  const options = await openPage(ext('options'), WIDTH);
  await options.waitForSelector('li.topic');
  await options.addStyleTag({ content: `body { zoom: ${OPTIONS_ZOOM}; } .opt-header, #add-form { display: none; }` });
  await options.fill('#probe', 'Async Rust with Tokio');
  await options.locator('#probe').blur();
  await options.evaluate(() => window.scrollTo(0, 0));
  await pause(options);
  await screenshot('screenshot-4-options.png', 'Edit keywords and test a title to see why it stays', await shot(options));

  const welcome = await openPage(ext('welcome'), WIDTH);
  for (const name of ['Rust programming', 'Chess']) await welcome.click(`.pack-card >> text=${name}`);
  await welcome.evaluate(() => document.activeElement.blur());
  await pause(welcome);
  await screenshot('screenshot-5-welcome.png', 'Start with ready-made topic packs or add your own', await shot(welcome));

  // No product name on the tiles, so they survive a rename (see the name decision in listing.md).
  const tile = (name, width, height, unit) => render(name, width, height, `<style>
      body { display: flex; align-items: center; justify-content: center; gap: ${unit * 6}px; background: linear-gradient(135deg, #3f3cbb, #24226f); color: #fff; }
      svg { width: ${unit * 30}px; height: ${unit * 30}px; border-radius: ${unit * 7}px; box-shadow: 0 0 0 ${unit * 0.5}px #fff5; }
      p { margin: 0; font-size: ${unit * 10}px; line-height: 1.15; font-weight: 700; }
    </style>${icon}<p>Keep your<br>feed on topic</p>`);
  await tile('promo-small.png', 440, 280, 3.8);
  await tile('promo-marquee.png', 1400, 560, 9);
} finally {
  await context.close();
}
console.log('Rendered 5 screenshots and 2 promo tiles into docs/store/images/');
