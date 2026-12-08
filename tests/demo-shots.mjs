// Review screenshots of every demo in its main states, at phone and desktop width.
// Usage: npm run build && node tests/demo-shots.mjs <round>
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { serve } from './server.mjs';

const round = process.argv[2] ?? '1';
const dir = new URL(`./screenshots/round-${round}/`, import.meta.url).pathname;
await mkdir(dir, { recursive: true });

const live = async (page, kind) => {
  const frame = page.locator(`[data-demo-kind="${kind}"]`);
  await frame.scrollIntoViewIfNeeded();
  await frame.and(page.locator('[data-demo-state="live"]')).waitFor();
  return frame;
};

/** Each shot: [name, path, async (page) => locator to capture]. */
const SHOTS = [
  ['typist-page-top', '/builds/serial-typist/', async () => null],
  ['typist-page-body', '/builds/serial-typist/', async (page) => page.locator('.cs__body')],
  ['typist-video', '/builds/serial-typist/', async (page) => page.locator('section.dm').nth(0)],
  ['typist-session', '/builds/serial-typist/', async (page) => page.locator('section.dm').nth(1)],
  ['typist-empty', '/builds/serial-typist/', async (page) => live(page, 'typist')],
  [
    'typist-typed',
    '/builds/serial-typist/',
    async (page) => {
      const frame = await live(page, 'typist');
      await frame.getByRole('textbox').focus();
      await page.keyboard.type('the quick brown fox jumps over the lazy dog and then keeps on typing', { delay: 70 });
      return frame;
    },
  ],
  [
    'typist-replay',
    '/builds/serial-typist/',
    async (page) => {
      const frame = await live(page, 'typist');
      await frame.locator('label[for="ty-mode-replay"]').click();
      return frame;
    },
  ],
  ['grokking-baseline', '/research/grokking/', async (page) => live(page, 'grokking')],
  [
    'grokking-no-decay',
    '/research/grokking/',
    async (page) => {
      const frame = await live(page, 'grokking');
      await frame.locator('label[for="grok-run-noDecay"]').click();
      await frame.getByRole('slider').focus();
      await page.keyboard.press('End');
      return frame;
    },
  ],
  ['explorer-first', '/research/causal-probe/', async (page) => live(page, 'explorer')],
  [
    'explorer-hidden-miss',
    '/research/causal-probe/',
    async (page) => {
      const frame = await live(page, 'explorer');
      await frame.getByRole('checkbox').check();
      await frame.locator('.ex-mark--miss').first().click();
      return frame;
    },
  ],
  ['probe-verdict', '/research/causal-probe/', async (page) => page.locator('section.dm').nth(1)],
  [
    'probe-steering',
    '/research/causal-probe/',
    async (page) => {
      const section = page.locator('section.dm').nth(2);
      await section.scrollIntoViewIfNeeded();
      await section.locator('.rk__col--first .rk__dot').first().hover();
      return section;
    },
  ],
  ['superposition-default', '/research/superposition/', async (page) => live(page, 'superposition')],
  [
    'superposition-diff',
    '/research/superposition/',
    async (page) => {
      const frame = await live(page, 'superposition');
      await frame.getByRole('checkbox').check();
      await frame.getByRole('slider').focus();
      await page.keyboard.press('End');
      await frame.locator('.sp-grids').focus();
      for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowLeft');
      return frame;
    },
  ],
];

const server = await serve(4327);
const browser = await chromium.launch();
try {
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    for (const reduced of [false, true]) {
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference' });
      const page = await context.newPage();
      page.setDefaultTimeout(180_000);
      if (reduced) {
        // The static fallback each demo keeps for reduced-motion and no-JS visitors.
        for (const [kind, path] of [['typist', '/builds/serial-typist/'], ['grokking', '/research/grokking/'], ['explorer', '/research/causal-probe/'], ['superposition', '/research/superposition/']]) {
          await page.goto(server.url + path, { waitUntil: 'load' });
          const frame = page.locator(`[data-demo-kind="${kind}"]`);
          await frame.scrollIntoViewIfNeeded();
          await page.waitForTimeout(900);
          await frame.screenshot({ path: `${dir}${kind}-fallback-${width}.png` });
        }
      } else {
        for (const [name, path, prepare] of SHOTS) {
          await page.goto(server.url + path, { waitUntil: 'load' });
          const target = await prepare(page);
          await target?.scrollIntoViewIfNeeded();
          await page.waitForTimeout(900);
          // No target: the first screen of the page.
          await (target ?? page).screenshot({ path: `${dir}${name}-${width}.png` });
        }
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
  await server.stop();
}
