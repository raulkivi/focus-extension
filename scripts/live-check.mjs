// Checks src/content/selectors.js against live YouTube, signed out. Run with `npm run check:live`.
// Exit code: 0 = search and watch verified, 1 = selectors broken, 2 = could not tell.
import { chromium } from 'playwright';
import { checkLivePages } from './livePages.js';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
  const context = await browser.newContext({ locale: 'en-US', viewport: { width: 1366, height: 800 } });
  const results = await checkLivePages(context);
  for (const r of results) {
    console.log(`${r.status.toUpperCase().padEnd(12)} ${r.surface.padEnd(6)} ${r.landedOn}`);
    if (r.items !== undefined) {
      console.log(`  items ${r.items}, title ${r.withTitle}, channel ${r.withChannel}, channel link ${r.withChannelLink}`);
    }
    for (const problem of r.problems) console.log(`  - ${problem}`);
  }
  // The signed-out home feed is normally empty, so only search and watch must be conclusive.
  if (results.some((r) => r.status === 'broken')) process.exitCode = 1;
  else if (results.some((r) => r.surface !== 'home' && r.status !== 'ok')) process.exitCode = 2;
} catch (e) {
  console.error(`Could not check YouTube: ${e.message.split('\n')[0]}`);
  process.exitCode = 2;
} finally {
  await browser.close();
}
