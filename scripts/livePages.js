// Visits YouTube's home, search and watch pages in a given browser context and samples each one.
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { SURFACE_ROOTS, VIDEO_LINK } from '../src/content/selectors.js';
import { assessSample, assessAiLabel } from './selectorHealth.js';

const ORIGIN = 'https://www.youtube.com';
const QUERY = 'rust programming';
// These carried the label on 2026-12-23; a removed video only makes the check inconclusive.
export const AI_LABELLED_SAMPLES = ['kEH068xLGMU', 'Co53EN0fIAs', '7TG_NKu2TUc'];
const AI_LABEL_GAP_MS = 1000;

async function bundle(entry, globalName) {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL(entry, import.meta.url))],
    bundle: true, write: false, format: 'iife', globalName, target: 'chrome120',
  });
  return outputFiles[0].text;
}

const bundleSampler = () => bundle('./selectorHealth.js', 'SelectorHealth');
// The extension's own fetcher, so the request and the marker test cannot drift from what the extension sends.
const bundleLabelFetcher = () => bundle('../src/content/aiLabelFetch.js', 'LabelCheck');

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

/**
 * Asks YouTube for each known labelled watch page, signed out, with the extension's own fetcher. The search page
 * only supplies a same-origin context, so the requests look like the content script's.
 */
export async function checkAiLabel(context) {
  const labelFetcher = await bundleLabelFetcher();
  const page = await context.newPage();
  await page.goto(`${ORIGIN}/results?search_query=test`, { waitUntil: 'domcontentloaded' });
  const samples = [];
  for (const [i, id] of AI_LABELLED_SAMPLES.entries()) {
    if (i > 0) await page.waitForTimeout(AI_LABEL_GAP_MS);
    // The error is caught inside the page so its message comes back as data, not as a rejected evaluate().
    samples.push(await page.evaluate(`${labelFetcher};(async () => {
      try {
        const labelled = await LabelCheck.createLabelFetcher({ fetch: (url, init) => fetch(url, init) })(${JSON.stringify(id)});
        return { id: ${JSON.stringify(id)}, labelled };
      } catch (e) {
        return { id: ${JSON.stringify(id)}, error: e.message };
      }
    })()`));
  }
  const landedOn = page.url();
  await page.close();
  return { ...assessAiLabel(samples), landedOn };
}
