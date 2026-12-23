// Renders the README images (docs/images/*.png) and the demo GIF (docs/images/demo.gif).
// Loads dist/ into Chromium against the mock pages in mockSite.mjs, so no real
// YouTube content appears. Run with `npm run screenshots` (needs ffmpeg on PATH).
// The demo follows a first run: welcome page, filtered feed with the focus bar, popup, Show them, pause,
// then hiding a channel from the popup on a video page.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { launchDemo, pause, shot } from './mockSite.mjs';

const OUT = path.resolve('docs/images');
mkdirSync(OUT, { recursive: true });
const FRAMES = mkdtempSync(path.join(tmpdir(), 'ytf-frames-'));

// Fresh install state: nothing is hidden yet and no topic is chosen.
const { context, worker, ext } = await launchDemo({
  settings: {
    enabled: false, surfaces: { home: true, search: true, watch: true, shorts: true }, topics: [],
    pausedUntil: null, pauseLength: '15m', focusBar: true, dimHidden: false,
  },
});

let frameNo = 0;
const playlist = [];

try {
  let feed = await context.newPage();
  await feed.setViewportSize({ width: 1040, height: 900 });
  await feed.goto('https://www.youtube.com/');

  const stage = await context.newPage();
  await stage.setViewportSize({ width: 1280, height: 800 });

  const popup = await context.newPage();
  await popup.setViewportSize({ width: 360, height: 640 });
  // The popup reads the counts from the active tab, so put the feed in front before it loads.
  const refreshPopup = async () => {
    await feed.bringToFront();
    await popup.goto(ext('popup'));
    await popup.waitForSelector('.card');
    await pause(popup);
  };

  /** One GIF frame: a caption on top, the page on the left and the popup on the right (or the page alone). */
  async function frame(step, caption, left, seconds, withPopup = true) {
    const panel = withPopup ? await shot(popup.locator('body')) : null;
    await stage.setContent(`<!doctype html><style>
      body { margin: 0; width: 1280px; height: 800px; background: #eeeef4; font: 15px system-ui, sans-serif; color: #1c1b3a; }
      .cap { height: 64px; display: flex; align-items: center; gap: 14px; padding: 0 28px; font-size: 22px; font-weight: 600; }
      .cap b { background: #3f3cbb; color: #fff; border-radius: 99px; padding: 4px 12px; font-size: 15px; }
      .row { display: flex; gap: 24px; padding: 0 28px; align-items: flex-start; }
      .main { ${withPopup ? 'width: 780px;' : 'height: 660px;'} border-radius: 10px; box-shadow: 0 4px 18px #0002; }
      .side { display: grid; gap: 8px; justify-items: start; }
      .side small { color: #5b5a80; text-transform: uppercase; letter-spacing: .08em; font-weight: 600; }
      .panel { width: 360px; border-radius: 10px; box-shadow: 0 4px 18px #0002; background: #fff; }
    </style><div class="cap"><b>${step}</b>${caption}</div>
    <div class="row"><img class="main" src="${left}">
      ${panel ? `<div class="side"><small>Toolbar popup</small><img class="panel" src="${panel}"></div>` : ''}</div>`);
    const file = path.join(FRAMES, `f${String(++frameNo).padStart(4, '0')}.png`);
    await stage.screenshot({ path: file });
    playlist.push(`file '${file}'`, `duration ${seconds}`);
  }

  await pause(feed);
  await feed.screenshot({ path: path.join(OUT, 'feed-before.png') });

  // A fresh install has Focus mode on; it only hid nothing above because no topic existed yet.
  await worker.evaluate(async () => {
    const { settings } = await chrome.storage.sync.get('settings');
    await chrome.storage.sync.set({ settings: { ...settings, enabled: true } });
  });

  // 1. Welcome page: pick packs.
  const welcome = await context.newPage();
  await welcome.setViewportSize({ width: 1100, height: 700 });
  await welcome.goto(ext('welcome'));
  const pickCaption = 'First run: pick the topics you come to YouTube for';
  await frame('1', pickCaption, await shot(welcome, { fullPage: true }), 2, false);
  for (const name of ['Rust programming', 'Chess']) {
    await welcome.click(`.pack-card >> text=${name}`);
    await pause(welcome, 200);
    await frame('1', pickCaption, await shot(welcome, { fullPage: true }), 1.6, false);
  }
  await welcome.screenshot({ path: path.join(OUT, 'welcome.png'), fullPage: true });

  // 2. Start focusing: the welcome page opens YouTube, which is the mock feed here.
  await feed.close();
  await welcome.click('#start');
  await welcome.waitForURL('https://www.youtube.com/');
  feed = welcome;
  await feed.setViewportSize({ width: 1040, height: 900 });
  await feed.waitForSelector('[data-youtube-focus-bar] .bar');
  await pause(feed, 600);
  await refreshPopup();
  await frame('2', 'Start focusing: off-topic videos and Shorts go away, and the focus bar counts them', await shot(feed), 3.5);
  await feed.screenshot({ path: path.join(OUT, 'feed-after.png') });
  await popup.locator('body').screenshot({ path: path.join(OUT, 'popup.png') });

  // 3. Show them: hidden items come back dimmed.
  const revealCaption = 'Show them: hidden items come back dimmed, on this tab only';
  await popup.locator('.reveal').evaluate((el) => { el.style.outline = '3px solid #ff9800'; el.style.outlineOffset = '2px'; });
  await frame('3', revealCaption, await shot(feed), 1.6);
  await feed.bringToFront();
  await popup.click('.reveal');
  await popup.waitForSelector('.reveal >> text=Hide again');
  await pause(feed, 600);
  await frame('3', revealCaption, await shot(feed), 3.5);
  await popup.click('.reveal');
  await popup.waitForSelector('.reveal >> text=Show them');
  await pause(feed, 600);

  // 4. Pause: every video is visible until the pause ends by itself.
  await popup.click('.pause');
  await popup.waitForSelector('.resume');
  await pause(feed, 600);
  await frame('4', 'Pause for 15 minutes: every video is back, and focus resumes by itself', await shot(feed), 3.5);
  await popup.click('.resume');
  await popup.waitForSelector('.reveal');
  await pause(feed, 600);

  // 5. On a video page, hide its channel from the suggestions.
  await feed.goto('https://www.youtube.com/watch?v=demo');
  await feed.waitForSelector('yt-lockup-view-model');
  await pause(feed, 600);
  await refreshPopup();
  await popup.waitForSelector('.this-channel');
  const channelCaption = 'On a video page: always hide a channel, even when its titles match your topics';
  await frame('5', channelCaption, await shot(feed), 3);
  await feed.bringToFront();
  await popup.click('.this-channel >> text=Always hide');
  await popup.waitForSelector('.this-channel [aria-pressed="true"]');
  await pause(feed, 600);
  await refreshPopup();
  await frame('5', channelCaption, await shot(feed), 3.5);
  await popup.locator('body').screenshot({ path: path.join(OUT, 'popup-channel.png') });
  await worker.evaluate(async () => {
    const { channels } = await chrome.storage.sync.get('channels');
    await chrome.storage.sync.set({ channels: [...channels, { id: 'demo', name: 'Ferris Academy', handle: '@ferrisacademy', rule: 'allow' }] });
  });

  // The options page, with the topics the welcome page created.
  const options = await context.newPage();
  await options.setViewportSize({ width: 1100, height: 900 });
  await options.goto(ext('options'));
  await options.waitForSelector('li.topic');
  await options.fill('#probe', 'Rust with Tokio: a gentle intro');
  await options.fill('#probe-channel', 'Hype Machine');
  await pause(options);
  await options.screenshot({ path: path.join(OUT, 'options.png'), fullPage: true });
} finally {
  await context.close();
}

// The concat demuxer needs the last file listed twice to honour its duration.
playlist.push(playlist.at(-2));
const list = path.join(FRAMES, 'frames.txt');
writeFileSync(list, playlist.join('\n'));
execFileSync('ffmpeg', [
  '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list,
  '-vf', 'fps=10,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
  '-loop', '0', path.join(OUT, 'demo.gif'),
]);
console.log(`Rendered ${frameNo} frames into docs/images/demo.gif and 6 screenshots into docs/images/`);
