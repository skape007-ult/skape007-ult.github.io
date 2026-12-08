// Captures the static hero fallback (public/hero-poster.avif and .png) from the
// live shader. Build first, then run `npm run poster` and rebuild.
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { serve } from '../tests/server.mjs';

const WIDTH = 1600;
const HEIGHT = 900;
const out = (name) => new URL(`../public/${name}`, import.meta.url).pathname;

const server = await serve(4323);
const browser = await chromium.launch();
try {
  // 88svh of a 1023px viewport gives a 900px hero.
  const page = await browser.newPage({ viewport: { width: WIDTH, height: 1023 }, deviceScaleFactor: 1 });
  await page.goto(server.url, { waitUntil: 'load' });
  await page.addStyleTag({
    content: '.hero__mask,.hero__content,.hero__poster,.nav{visibility:hidden!important}body::after{display:none!important}',
  });
  await page.waitForSelector('[data-field][data-live="true"]', { timeout: 20_000 });
  await page.waitForTimeout(900);
  const shot = await page.locator('[data-field]').screenshot({ type: 'png' });
  const image = sharp(shot).resize(WIDTH, HEIGHT, { fit: 'cover' });
  await image.clone().avif({ quality: 45, effort: 9 }).toFile(out('hero-poster.avif'));
  await image.clone().resize(1200, 675).png({ palette: true, colours: 48, compressionLevel: 9 }).toFile(out('hero-poster.png'));
  console.log('Wrote public/hero-poster.avif and public/hero-poster.png');
} finally {
  await browser.close();
  await server.stop();
}
