// Visual review screenshots. Usage: npm run build && npm run screenshots -- <round-number>
import { mkdir } from 'node:fs/promises';
import { chromium, firefox, webkit } from '@playwright/test';
import { serve } from './server.mjs';

const round = process.argv[2] ?? '1';
const only = process.argv[3];
const dir = new URL(`./screenshots/round-${round}/`, import.meta.url).pathname;
await mkdir(dir, { recursive: true });

const pages = [
  ['home', '/'],
  ['causal-probe', '/research/causal-probe/'],
  ['grokking', '/research/grokking/'],
  ['superposition', '/research/superposition/'],
  ['natural-deduction', '/research/natural-deduction/'],
  ['causal-interventions', '/research/causal-interventions/'],
  ['writing', '/writing/'],
  ['fiction', '/writing/fiction/'],
  ['fiction-hope', '/writing/fiction/hope/'],
  ['404', '/404.html'],
];

const matrix = [
  { name: 'chromium', type: chromium, sizes: [[360, 800], [390, 844], [768, 1024], [1440, 900], [2560, 1080]] },
  { name: 'webkit', type: webkit, sizes: [[390, 844], [1440, 900]] },
  { name: 'firefox', type: firefox, sizes: [[390, 844], [1440, 900]] },
];

const server = await serve(4324);
try {
  for (const { name, type, sizes } of matrix) {
    if (only && only !== name) continue;
    const browser = await type.launch();
    for (const [width, height] of sizes) {
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
      const page = await context.newPage();
      for (const [slug, path] of pages) {
        await page.goto(server.url + path, { waitUntil: 'load' });
        await page.waitForTimeout(1500);
        await page.screenshot({ path: `${dir}${slug}-${name}-${width}x${height}-fold.png` });
        // Scroll through once so scroll-triggered readouts settle, then capture the full page.
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) {
            scrollTo({ top: y, behavior: 'instant' });
            await new Promise((resolve) => setTimeout(resolve, 80));
          }
          scrollTo({ top: 0, behavior: 'instant' });
        });
        await page.waitForTimeout(1100);
        await page.screenshot({ path: `${dir}${slug}-${name}-${width}x${height}-full.png`, fullPage: true });
      }
      await context.close();
    }
    await browser.close();
  }
} finally {
  await server.stop();
}
console.log(`Screenshots saved to tests/screenshots/round-${round}/`);
