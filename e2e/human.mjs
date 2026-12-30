// Human-made only topics: a video that YouTube labels as made with AI is hidden, against mock watch pages.
import * as yt from '../tests/fixtures/youtube.js';
import { RUST, visible } from './harness.mjs';

const HIDDEN = 'data-youtube-focus-hidden';
const LABEL = 'data-youtube-focus-label';
const AI = 'AAAAAAAAAAA';
const HUMAN = 'BBBBBBBBBBB';
const BROKEN = 'CCCCCCCCCCC';
const IDS = [AI, HUMAN, BROKEN];
const SWITCH = 'button[role=switch][aria-label="Rust human-made only"]';
const FEED = `<html><head></head><body>${yt.homePage(
  IDS.map((id) => yt.richItem(`Rust ${id[0]}`, 'Some Channel', `/watch?v=${id}`)).join(''))}</body></html>`;

const today = () => Math.floor(Date.now() / 86400000);
const settle = (page) => page.waitForTimeout(1500);

/** Polls until `test` holds, so that a failure shows up as a failed check rather than a crash. */
async function eventually(test, timeout = 10000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await test()) return true;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return false;
}

export async function run(h) {
  await h.setSettings();
  await h.clearLocal();
  // A cookie that the page itself sends, so "no cookie on the label requests" means something.
  await h.context.addCookies([{ name: 'SID', value: 'signed-in', domain: '.youtube.com', path: '/', secure: true }]);

  const requests = []; // the label requests: { id, headers }
  let pageCookie;
  let redirecting = false; // whether the broken video sends the request on to another site
  const elsewhere = []; // requests to that site
  const page = await h.context.newPage();
  page.on('pageerror', (e) => h.check(`human-only feed page error: ${e.message}`, false));
  await page.route('https://www.youtube.com/**', async (route) => {
    const url = new URL(route.request().url());
    const headers = await route.request().allHeaders();
    const id = url.pathname === '/watch' ? url.searchParams.get('v') : null;
    if (!id) {
      pageCookie = headers.cookie;
      return route.fulfill({ contentType: 'text/html', body: FEED });
    }
    requests.push({ id, headers });
    if (id === BROKEN && redirecting) return route.fulfill({ status: 302, headers: { location: 'https://elsewhere.example/' } });
    if (id === BROKEN) return route.fulfill({ status: 500, body: 'broken' });
    // The human-made video's page suggests a video titled like the label, which must not count as the label.
    const body = id === AI ? yt.watchPageText() : yt.suggestingWatchPageText('Made with AI');
    return route.fulfill({ contentType: 'text/html', body });
  });

  page.on('request', (request) => { if (new URL(request.url()).host === 'elsewhere.example') elsewhere.push(request.url()); });

  const tile = (id) => page.locator(`ytd-rich-item-renderer:has(a[href$="${id}"])`);
  const isHidden = async (id) => (await tile(id).getAttribute(HIDDEN)) !== null;
  const shown = () => visible(page, 'ytd-rich-item-renderer');
  const asked = (id) => requests.filter((r) => r.id === id).length;
  const onlyAiHidden = async () => await isHidden(AI) && !(await isHidden(HUMAN)) && !(await isHidden(BROKEN));

  await page.goto('https://www.youtube.com/');
  await settle(page);
  h.check('human-only off: nothing is requested', requests.length === 0);
  h.check('human-only off: all three videos stay', (await shown()) === 3);

  const options = await h.openExt('options');
  const dayBefore = today();
  await options.click(SWITCH);
  await options.waitForSelector(`${SWITCH}[aria-checked="true"]`);
  h.check('options switch saves humanOnly', (await h.getSettings()).topics[0].humanOnly === true);

  h.check('human-only: the labelled video is hidden, the other two stay',
    await eventually(async () => asked(BROKEN) > 0 && await onlyAiHidden()));
  await settle(page);
  h.check('human-only: the other two are visible', (await shown()) === 2);
  h.check('human-only: a video whose page suggests one titled "Made with AI" stays visible',
    asked(HUMAN) === 1 && await tile(HUMAN).isVisible());
  h.check(`human-only: each video is requested once (${requests.map((r) => r.id[0]).join('')})`,
    requests.length === 3 && IDS.every((id) => asked(id) === 1));
  h.check('human-only: the page itself sends the cookie', Boolean(pageCookie?.includes('SID=')));
  h.check('human-only: requests carry no cookie', requests.every((r) => r.headers.cookie === undefined));
  h.check('human-only: requests ask for English', requests.every((r) => r.headers['accept-language'] === 'en'));
  h.check('human-only: requests carry no referrer', requests.every((r) => r.headers.referer === undefined));

  let cache = {};
  await eventually(async () => {
    cache = (await h.getLocal('aiLabels')) ?? {};
    return AI in cache && HUMAN in cache;
  });
  const entry = (id, flag) => cache[id]?.[0] === flag && cache[id][1] >= dayBefore && cache[id][1] <= today();
  h.check(`human-only: the answers are stored (${JSON.stringify(cache)})`, entry(AI, 1) && entry(HUMAN, 0));
  h.check('human-only: a failed request is not stored', !(BROKEN in cache));

  requests.length = 0;
  redirecting = true;
  await page.reload();
  h.check('after a reload the labelled video is hidden again', await eventually(async () => asked(BROKEN) > 0 && await onlyAiHidden()));
  await settle(page);
  h.check('after a reload no stored video is requested again', asked(AI) === 0 && asked(HUMAN) === 0);

  h.check('human-only: a redirect to another site is not followed', asked(BROKEN) === 1 && elsewhere.length === 0);

  await options.check('input[name=videoLabels]');
  await page.waitForSelector(`[${LABEL}="Labelled AI"]`, { state: 'attached' });
  h.check('the hidden video says why', (await tile(AI).getAttribute(LABEL)) === 'Labelled AI');

  await options.click(SWITCH);
  await options.waitForSelector(`${SWITCH}[aria-checked="false"]`);
  h.check('switch off: the labelled video returns', await eventually(async () => (await shown()) === 3));
  const forgotten = async () => (await h.getLocal('aiLabels')) === undefined;
  h.check('switch off: the list of checked videos is deleted', await eventually(forgotten));
  await settle(page); // longer than the pause before an open tab saves
  h.check('switch off: the open tab does not write the list back', await forgotten());

  // A list left behind by an older version goes with the next YouTube page.
  const putList = () => h.worker.evaluate((day) => chrome.storage.local.set({ aiLabels: { AAAAAAAAAAA: [1, day] } }), today());
  await putList();
  await page.reload();
  h.check('an unused list is deleted when YouTube opens', await eventually(forgotten));

  await options.close();
  await page.close();

  // Without a YouTube tab the worker has to do it.
  const rust = (await h.getSettings()).topics[0];
  await h.setSettings({ topics: [{ ...rust, humanOnly: true }] });
  await putList();
  await h.setSettings({ topics: [{ ...rust, humanOnly: true, enabled: false }] });
  await new Promise((resolve) => setTimeout(resolve, 500));
  h.check('a human-only topic that is switched off keeps the list', !(await forgotten()));
  await h.setSettings({ topics: [{ ...rust, humanOnly: false }] });
  h.check('the list is deleted without a YouTube tab open', await eventually(forgotten));
  await h.context.clearCookies({ name: 'SID' });
  await botCheck(h);
  await h.clearLocal();
  await h.setSettings();
}

/** YouTube answers every label request with a bot check: the extension stops asking and stores no answer. */
async function botCheck(h) {
  await h.clearLocal();
  await h.setSettings({ topics: [{ ...RUST, humanOnly: true }] });
  const ids = ['D', 'E', 'F', 'G', 'H'].map((letter) => letter.repeat(11));
  const item = (id) => yt.richItem(`Rust ${id[0]}`, 'Some Channel', `/watch?v=${id}`);
  const feed = `<html><head></head><body>${yt.homePage(ids.map(item).join(''))}</body></html>`;

  const asked = [];
  const page = await h.context.newPage();
  page.on('pageerror', (e) => h.check(`bot check page error: ${e.message}`, false));
  await page.route('https://www.youtube.com/**', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname !== '/watch') return route.fulfill({ contentType: 'text/html', body: feed });
    asked.push(url.searchParams.get('v'));
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: yt.botCheckPageText() });
  });
  await page.goto('https://www.youtube.com/');
  await eventually(() => asked.length >= 2);
  await settle(page);
  // Two requests run at a time, so both are out before the first answer arrives.
  h.check(`bot check: only the first two videos are requested (${asked.map((id) => id[0]).join('')})`, asked.length === 2);

  // A new tile causes a rescan, which must not start the requests again.
  await page.locator('ytd-rich-item-renderer').last().evaluate((el, html) => el.insertAdjacentHTML('afterend', html), item('I'.repeat(11)));
  await page.waitForTimeout(2500); // longer than the 1 s pause before answers are saved
  h.check('bot check: a new video is not requested either', asked.length === 2);
  h.check('bot check: all videos stay visible', (await visible(page, 'ytd-rich-item-renderer')) === ids.length + 1);
  const stored = (await h.getLocal('aiLabels')) ?? {};
  h.check(`bot check: no answer is stored (${JSON.stringify(stored)})`, Object.keys(stored).length === 0);
  await page.close();
}
