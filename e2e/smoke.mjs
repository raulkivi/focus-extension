// End-to-end smoke test: loads dist/ into Chromium, serves fake YouTube pages and runs each area.
// Run with `npm run test:e2e` after `npm run build`. Needs Playwright with a Chromium build.
import { launch } from './harness.mjs';

const AREAS = ['install', 'feed', 'labels', 'popup', 'options', 'welcome', 'focusBar', 'ai', 'human'];

const h = await launch();
try {
  for (const area of AREAS) await (await import(`./${area}.mjs`)).run(h);
} catch (e) {
  h.check(`e2e crashed: ${e.message}`, false);
} finally {
  await h.close();
}
if (h.failures.length) { console.error(`${h.failures.length} e2e check(s) failed`); process.exit(1); }
console.log('All e2e checks passed');
