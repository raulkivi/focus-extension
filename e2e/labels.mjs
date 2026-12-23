// Video labels: switched on in the options, drawn by CSS on the feed, removed again, no scan loop.
const LABEL = 'data-youtube-focus-label';

export async function run(h) {
  await h.setSettings({ dimHidden: true });
  const page = await h.openFeed();
  h.check('labels are off by default', (await page.locator(`[${LABEL}]`).count()) === 0);

  const options = await h.openExt('options');
  await options.check('input[name=videoLabels]');
  await page.waitForSelector(`[${LABEL}]`, { state: 'attached' });
  h.check('options switch saves videoLabels', (await h.getSettings()).videoLabels === true);

  const drawn = await page.locator(`[${LABEL}]`).evaluateAll((els) => els.map((e) => {
    const after = getComputedStyle(e, '::after');
    return { text: e.getAttribute('data-youtube-focus-label'), content: after.content, position: after.position, opacity: getComputedStyle(e).opacity };
  }));
  h.check('videos carry their reason', drawn.map((d) => d.text).join('|') === 'Rust|No topic matches');
  h.check('labels are drawn out of the flow', drawn.every((d) => d.content !== 'none' && d.position === 'absolute'));
  h.check('a dimmed video keeps a readable label', drawn[1].opacity === '1'
    && (await page.locator(`[${LABEL}="No topic matches"] > *`).first().evaluate((e) => getComputedStyle(e).opacity)) === '0.45');

  // The page observer watches childList, so a quiet second means that scans have settled.
  const mutations = await page.evaluate(async () => {
    let count = 0;
    const observer = new MutationObserver((records) => { count += records.length; });
    await new Promise((resolve) => setTimeout(resolve, 1000));
    observer.observe(document.documentElement, { childList: true, attributes: true, subtree: true });
    await new Promise((resolve) => setTimeout(resolve, 1500));
    return count;
  });
  h.check('labels cause no scan loop', mutations === 0);

  await options.uncheck('input[name=videoLabels]');
  await page.waitForFunction((attr) => !document.querySelector(`[${attr}]`), LABEL);
  h.check('switching labels off removes them and their styles', (await page.locator('style[data-youtube-focus-labels]').count()) === 0);
  await options.close();
  await page.close();
}
