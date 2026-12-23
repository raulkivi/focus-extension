// Optional AI fallback with a fake LanguageModel in the service worker and on the options page.
// The real model needs a GPU or 16 GB of RAM and a large download, so it is never exercised here.
import { readFileSync } from 'node:fs';
import { RUST, visible } from './harness.mjs';

/** Runs inside the browser: replaces the real API and logs every call in `globalThis.aiLog`. */
function installFake(availability) {
  globalThis.aiLog = [];
  const log = (entry) => globalThis.aiLog.push(entry);
  const session = {
    clone: async () => session,
    prompt: async (text) => { log(`prompt ${text}`); return JSON.stringify({ topic: text.includes('Cat videos') ? 0 : -1 }); },
    destroy() {},
  };
  globalThis.LanguageModel = {
    availability: async () => { log('availability'); return availability; },
    create: async ({ monitor } = {}) => {
      log('create');
      monitor?.({ addEventListener: (_type, fn) => fn({ loaded: 0.5, total: 1 }) });
      availability = 'available';
      return session;
    },
  };
}

export async function run(h) {
  const workerLog = () => h.worker.evaluate(() => globalThis.aiLog);
  const hiddenCount = (page) => page.locator('[data-youtube-focus-hidden]').count();
  const openOptions = async (availability) => {
    const page = await h.context.newPage();
    page.on('pageerror', (e) => h.check(`AI options page error: ${e.message}`, false));
    await page.addInitScript(installFake, availability);
    await page.goto(`chrome-extension://${new URL(h.worker.url()).host}/options.html`);
    await page.waitForFunction(() => document.getElementById('ai-status').textContent);
    return page;
  };
  const status = (page, text) => page.waitForFunction((t) => document.getElementById('ai-status').textContent.includes(t), text);

  // Default settings: same feed as before, and nothing touches the model.
  await h.setSettings();
  await h.worker.evaluate(installFake, 'available');
  let page = await h.openFeed();
  await page.waitForTimeout(1000);
  h.check('AI off: the feed is unchanged', (await visible(page, 'ytd-rich-item-renderer')) === 1 && (await hiddenCount(page)) === 2);
  h.check('AI off: the worker never touches the model', (await workerLog()).length === 0);
  let options = await openOptions('available');
  h.check('AI off: the options page never touches the model', (await options.evaluate(() => globalThis.aiLog.length)) === 0);
  h.check('AI off: the switch is off', !(await options.isChecked('input[name=aiFallback]')));
  h.check('the content script has no model access of its own', !readFileSync('dist/content.js', 'utf8').includes('LanguageModel'));

  // Switched on from the options page, with the feed open.
  await options.check('input[name=aiFallback]');
  await status(options, 'Ready');
  h.check('AI on: ready state shown', !(await options.isVisible('#ai-download')));
  await page.waitForFunction(() => document.querySelectorAll('ytd-rich-item-renderer[data-youtube-focus-hidden]').length === 0);
  h.check('AI on: a video it assigns to a topic comes back', (await visible(page, 'ytd-rich-item-renderer')) === 2);
  h.check('AI on: the Shorts shelf stays hidden', (await visible(page, 'ytd-reel-shelf-renderer')) === 0);
  await page.waitForTimeout(800);
  const prompts = (await workerLog()).filter((e) => e.startsWith('prompt'));
  h.check('AI on: asks once, only about the video without a match', prompts.length === 1 && prompts[0].includes('Cat videos'));
  await options.check('input[name=videoLabels]');
  await page.waitForSelector('[data-youtube-focus-label]', { state: 'attached' });
  const labels = await page.locator('[data-youtube-focus-label]').evaluateAll((els) => els.map((e) => e.getAttribute('data-youtube-focus-label')).join('|'));
  h.check(`AI on: labels tell AI picks from keyword matches (${labels})`, labels === 'Rust|Rust (AI)');
  await options.fill('#probe', 'Cat fails');
  h.check('AI on: the title test says the AI may keep it', (await options.textContent('#verdict')).includes('unless the AI keeps it'));
  await options.close();
  await page.close();

  // Model not downloaded: the worker must not start the download; only the button may.
  await h.worker.evaluate(installFake, 'downloadable');
  // Other topics than above, because the worker still holds a session for those.
  await h.setSettings({ aiFallback: true, topics: [{ ...RUST, keywords: ['axum', 'tokio'] }] });
  page = await h.openFeed();
  await page.waitForTimeout(1000);
  h.check('AI not downloaded: feed as without AI', (await hiddenCount(page)) === 2);
  h.check('AI not downloaded: the worker checks once and creates nothing', (await workerLog()).join() === 'availability');
  await page.close();
  options = await openOptions('downloadable');
  await status(options, 'Not ready');
  h.check('AI not downloaded: no download without a click', !(await options.evaluate(() => globalThis.aiLog)).includes('create'));
  await options.click('#ai-download');
  await status(options, 'Ready');
  h.check('AI download button downloads', (await options.evaluate(() => globalThis.aiLog)).filter((e) => e === 'create').length === 1);
  await options.close();

  // The real API of this browser, whatever it supports: no page error and a state is shown.
  options = await h.openExt('options');
  await options.waitForFunction(() => !['', 'Checking…'].includes(document.getElementById('ai-status').textContent));
  console.log(`      real model state here: ${await options.getAttribute('#ai-status', 'data-state')}`);
  await options.close();
  await h.setSettings();
}
