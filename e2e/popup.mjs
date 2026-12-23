// Popup: topic list, pause/resume, reveal, first-run card.
import { visible, RUST } from './harness.mjs';
import * as yt from '../tests/fixtures/youtube.js';

const DIM = () => document.documentElement.getAttribute('data-youtube-focus-mode') === 'dim';

export async function run(h) {
  await h.setSettings({ topics: [RUST, { id: 'c', name: 'Chess', keywords: ['endgame'], enabled: true }] });
  const feed = await h.openFeed();
  const rich = () => visible(feed, 'ytd-rich-item-renderer');

  const popup = await h.openExt('popup');
  await popup.waitForSelector('text=Focus is');
  const body = await popup.textContent('body');
  h.check('popup lists active topics', body.includes('Rust') && body.includes('Chess'));

  // UX-7b: pause and resume
  h.check('hiding is on before pause', (await rich()) === 1);
  await popup.reload();
  await popup.waitForSelector('text=Focus is on');
  h.check('popup shows the count text', (await popup.textContent('.count-label')).length > 0);
  await popup.click('button.pause');
  await popup.waitForSelector('text=Resume focus now');
  await feed.waitForFunction(() => !document.querySelector('[data-youtube-focus-hidden]'));
  h.check('pause shows every item', (await rich()) === 2);
  await popup.click('text=Resume focus now');
  await popup.waitForSelector('text=Focus is on');
  await feed.waitForSelector('[data-youtube-focus-hidden]', { state: 'attached' });
  h.check('resume restores hiding', (await rich()) === 1);

  // Reveal: the popup targets the active tab, so the feed must be in front when it loads.
  await feed.bringToFront();
  await popup.reload();
  await popup.waitForSelector('button.reveal >> text=Show them');
  await popup.click('button.reveal');
  await popup.waitForSelector('button.reveal >> text=Hide again');
  await feed.waitForFunction(DIM);
  h.check('reveal shows off-topic items', (await rich()) === 2);
  h.check('revealed items keep the hidden marker', (await feed.locator('[data-youtube-focus-hidden]').count()) === 2);
  h.check('reveal sets dim mode', await feed.evaluate(DIM));
  await popup.click('button.reveal');
  await popup.waitForSelector('button.reveal >> text=Show them');
  await feed.waitForFunction(() => !document.documentElement.hasAttribute('data-youtube-focus-mode')
    || document.documentElement.getAttribute('data-youtube-focus-mode') === 'hide');
  h.check('hide again hides them', (await rich()) === 1);
  h.check('CH-9 no channel buttons away from a video', (await popup.locator('.this-channel').count()) === 0);

  // CH-9: list the channel of the video being watched
  await feed.route('**/watch**', (route) => route.fulfill({ contentType: 'text/html', body: `<html><body>${yt.watchPage(
    yt.lockupItemCamel('Rust one', 'Fireship') + yt.lockupItemCamel('Rust two', 'Other'), { name: 'Fireship', href: '/@Fireship' })}</body></html>` }));
  await feed.goto('https://www.youtube.com/watch?v=1');
  await feed.bringToFront();
  await popup.reload();
  await popup.waitForSelector('.this-channel >> text=Fireship');
  const pressed = (label) => popup.waitForSelector(`.this-channel button[aria-pressed="true"] >> text=${label}`);
  await popup.click('.this-channel >> text=Always hide');
  await pressed('Always hide');
  await feed.waitForFunction(() => document.querySelectorAll('[data-youtube-focus-hidden]').length === 1);
  const [blocked] = await h.getChannels();
  h.check('CH-9 hides the current channel in the sidebar', blocked.handle === '@fireship' && blocked.rule === 'block');
  await popup.click('.this-channel >> text=Always show');
  await pressed('Always show');
  h.check('CH-9 switches the rule', (await h.getChannels()).map((c) => c.rule).join() === 'allow');
  await popup.click('.this-channel >> text=Always show');
  await popup.waitForFunction(() => !document.querySelector('.this-channel [aria-pressed="true"]'));
  h.check('CH-9 a second click removes the rule', (await h.getChannels()).length === 0);
  await popup.close();
  await feed.close();

  // UX-8: first run, no topics yet
  await h.setSettings({ topics: [] });
  const firstRun = await h.openExt('popup');
  await firstRun.waitForSelector('text=What do you come to YouTube for?');
  h.check('first-run card is shown', (await firstRun.textContent('#first-run')).includes('What do you come to YouTube for?'));
  await firstRun.click('#first-run button.pack >> nth=0');
  await firstRun.waitForSelector('#first-run', { state: 'detached' });
  const topics = (await h.getSettings()).topics;
  h.check('one pack click adds one topic', topics.length === 1 && topics[0].name === 'Rust programming');
  await firstRun.close();
}
