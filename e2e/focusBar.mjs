// Focus bar (UX-14): count, opt-out, pause and resume from the bar itself.
const BAR = '[data-youtube-focus-bar] .bar';

export async function run(h) {
  await h.setSettings();
  const page = await h.openFeed();
  await page.waitForSelector(BAR);
  const hiddenCount = await page.locator('[data-youtube-focus-hidden]').count();
  const text = await page.locator(BAR).textContent();
  h.check('UX-14 focus bar shows the hidden count',
    hiddenCount > 0 && new RegExp(`Focus is on\\.\\s*${hiddenCount}\\b`).test(text));

  await page.click(`${BAR} >> text=Pause 15 min`);
  await page.waitForSelector(`${BAR} >> text=Resume focus`);
  h.check('focus bar pause shows every item', (await page.locator('[data-youtube-focus-hidden]').count()) === 0);
  await page.click(`${BAR} >> text=Resume focus`);
  await page.waitForSelector('[data-youtube-focus-hidden]', { state: 'attached' });
  h.check('focus bar resume restores hiding', (await page.locator('[data-youtube-focus-hidden]').count()) === hiddenCount);
  await page.close();

  await h.setSettings({ focusBar: false });
  const plain = await h.openFeed();
  h.check('focus bar is absent when turned off', (await plain.locator('[data-youtube-focus-bar]').count()) === 0);
  await plain.close();
}
