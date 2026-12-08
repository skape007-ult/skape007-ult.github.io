// Section-level review screenshots. Usage: npm run build && node tests/section-shots.mjs <round> <path> <selector...>
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { serve } from './server.mjs';

const [round = '1', path = '/', ...selectors] = process.argv.slice(2);
const dir = new URL(`./screenshots/round-${round}/`, import.meta.url).pathname;
await mkdir(dir, { recursive: true });
const server = await serve(4326);
const browser = await chromium.launch();
try {
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.goto(server.url + path, { waitUntil: 'load' });
    for (const selector of selectors) {
      // Every match is captured, so one selector can cover all demos on a page.
      const targets = await page.locator(selector).all();
      for (const [i, target] of targets.entries()) {
        await target.scrollIntoViewIfNeeded();
        await page.waitForTimeout(1400);
        const name = `${path.replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'home'}${selector.replace(/\W+/g, '-')}${targets.length > 1 ? `-${i + 1}` : ''}`;
        await target.screenshot({ path: `${dir}${name}-${width}.png` });
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
  await server.stop();
}
