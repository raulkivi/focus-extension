// Hiding on the fixture feed: initial scan, lazy items, disable, dim setting.
import { visible } from './harness.mjs';
import * as yt from '../tests/fixtures/youtube.js';

export async function run(h) {
  await h.setSettings();
  const page = await h.openFeed();
  const rich = () => visible(page, 'ytd-rich-item-renderer');
  h.check('on-topic rich item visible', (await rich()) === 1);
  h.check('on-topic lockup visible', (await visible(page, 'yt-lockup-view-model')) === 1);
  h.check('shorts shelf hidden', (await visible(page, 'ytd-reel-shelf-renderer')) === 0);

  // Lazy-loaded item appears later, so the MutationObserver must catch it.
  await page.evaluate((html) => document.querySelector('#contents').insertAdjacentHTML('beforeend', html), yt.richItem('Celebrity gossip'));
  await page.waitForFunction(() => document.querySelectorAll('ytd-rich-item-renderer[data-youtube-focus-hidden]').length === 2);
  h.check('late off-topic item hidden', (await rich()) === 1);

  // Live settings change: disabling shows everything again.
  await h.setSettings({ enabled: false });
  await page.waitForFunction(() => !document.querySelector('[data-youtube-focus-hidden]'));
  h.check('disabling restores all items', (await rich()) === 3);

  await h.setSettings({ dimHidden: true });
  await page.waitForFunction(() => document.documentElement.getAttribute('data-youtube-focus-mode') === 'dim'
    && document.querySelector('[data-youtube-focus-hidden]'));
  h.check('dimHidden keeps hidden items visible', (await rich()) === 3 && (await visible(page, 'ytd-reel-shelf-renderer')) === 1);
  h.check('dimHidden sets dim mode', (await page.getAttribute('html', 'data-youtube-focus-mode')) === 'dim');

  // Ads: one that matches the topic stays; the others go, whether or not their title can be read.
  await h.setSettings();
  const contents = (html) => page.evaluate((h) => { document.querySelector('#contents').innerHTML = h; }, html);
  const before = await page.locator('#contents').innerHTML();
  await contents(yt.richAd(yt.adHeadline('Rust course')) + yt.richAd(yt.adHeadline('Cheap flights')) + yt.richAd(yt.imageAd()));
  await page.waitForFunction(() => document.querySelectorAll('ytd-rich-item-renderer[data-youtube-focus-hidden]').length === 2);
  h.check('only the on-topic ad stays', (await visible(page, 'ytd-ad-slot-renderer')) === 1);
  await contents(before);

  // Channel lists react live: block the on-topic items' channel, then allow it instead.
  const someChannel = (rule) => [{ id: 'c', name: 'Some Channel', handle: null, rule }];
  await h.setSettings({ channels: someChannel('block') });
  await page.waitForFunction(() => document.querySelectorAll('ytd-rich-item-renderer[data-youtube-focus-hidden]').length === 3);
  h.check('blocked channel hides on-topic videos too', (await rich()) === 0);
  await h.setSettings({ channels: someChannel('allow') });
  await page.waitForFunction(() => !document.querySelector('ytd-rich-item-renderer[data-youtube-focus-hidden]'));
  h.check('allowed channel keeps off-topic videos', (await rich()) === 3);
  await page.close();
}
