// Visits YouTube's home, search and watch pages in a given browser context and samples each one.
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { SURFACE_ROOTS, VIDEO_LINK } from '../src/content/selectors.js';
import { assessSample } from './selectorHealth.js';

const ORIGIN = 'https://www.youtube.com';
const QUERY = 'rust programming';

async function bundleSampler() {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL('./selectorHealth.js', import.meta.url))],
    bundle: true, write: false, format: 'iife', globalName: 'SelectorHealth', target: 'chrome120',
  });
  return outputFiles[0].text;
}

export async function checkLivePages(context, { settleMs = 5000 } = {}) {
  const sampler = await bundleSampler();
  const page = await context.newPage();
  const visit = async (surface, url) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(settleMs);
    await page.mouse.wheel(0, 2000);
    await page.waitForTimeout(settleMs / 2);
    // evaluate() runs through DevTools, so YouTube's CSP does not apply to it.
    const sample = await page.evaluate(`${sampler};SelectorHealth.sampleSurface(document, ${JSON.stringify(surface)})`);
    return { ...sample, ...assessSample(sample), landedOn: page.url() };
  };

  const results = [await visit('home', `${ORIGIN}/`)];
  results.push(await visit('search', `${ORIGIN}/results?search_query=${encodeURIComponent(QUERY)}`));
  const video = await page.locator(SURFACE_ROOTS.search).locator(VIDEO_LINK).first().getAttribute('href', { timeout: 2000 }).catch(() => null);
  results.push(video
    ? await visit('watch', new URL(video, ORIGIN).href)
    : { surface: 'watch', status: 'inconclusive', problems: ['No search result to open'], landedOn: page.url() });
  await page.close();
  return results;
}
