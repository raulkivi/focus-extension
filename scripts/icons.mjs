// Renders assets/icon.svg to static/icons/icon-<size>.png with Chromium.
// Run after editing the SVG: `npm run icons` (set CHROMIUM_PATH if needed).
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const SIZES = [16, 32, 48, 128];
// The Chrome Web Store asks for 96x96 artwork with 16 px of transparent padding per side in the 128 px icon.
// The toolbar sizes stay full: padding would shrink an already tiny drawing.
const PADDING = { 128: 16 };
const svg = readFileSync('assets/icon.svg', 'utf8');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
  for (const size of SIZES) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    const pad = PADDING[size] ?? 0;
    await page.setContent(
      `<style>html,body{margin:0;background:transparent}svg{display:block;margin:${pad}px;width:${size - 2 * pad}px;height:${size - 2 * pad}px}</style>${svg}`,
    );
    await page.screenshot({ path: `static/icons/icon-${size}.png`, omitBackground: true });
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(`Rendered ${SIZES.length} icons into static/icons/`);
