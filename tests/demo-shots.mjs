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
  [
    'typist-replay-text',
    '/builds/serial-typist/',
    async (page) => {
      const frame = await live(page, 'replay');
      const toggle = frame.locator('.dm-play');
      if ((await toggle.textContent()) === 'Pause') await toggle.click();
      await frame.getByRole('slider').fill('20000');
      return frame;
    },
  ],
  ['grokking-baseline', '/research/grokking/', async (page) => live(page, 'grokking')],
  [
    'grokking-rings',
    '/research/grokking/',
    async (page) => {
      const frame = await live(page, 'grokking');
      await frame.locator('[data-embeddings="ready"]').waitFor();
      await frame.getByRole('slider').focus();
      await page.keyboard.press('End');
      return frame.locator('.gk-embeddings');
    },
  ],
  [
    'nanogpt-tokens',
    '/builds/nanogpt/',
    async (page) => {
      const frame = await live(page, 'nanogpt-tokens');
      await frame.locator('[data-vocab="ready"]').waitFor();
      return frame;
    },
  ],
  ['nanogpt-loss', '/builds/nanogpt/', async (page) => page.locator('#ng-loss-title').locator('xpath=ancestor::section')],
  [
    'nanogpt-samples',
    '/builds/nanogpt/',
    async (page) => {
      const frame = await live(page, 'nanogpt-samples');
      await frame.locator('[data-samples="ready"]').waitFor();
      await frame.locator('label[for="ng-prompt-1"]').click();
      await frame.locator('label[for="ng-temp-1.1"]').click();
      await frame.locator('label[for="ng-seed-3"]').click();
      await page.waitForTimeout(7000);
      return frame;
    },
  ],
  [
    'nanogpt-live',
    '/builds/nanogpt/',
    async (page) => {
      const frame = await live(page, 'nanogpt-live');
      await frame.locator('#ng-load').click();
      await frame.locator('[data-model="ready"]').waitFor();
      await frame.locator('.ng-form button[type="submit"]').click();
      await frame.locator('#ng-status', { hasText: 'tokens in' }).waitFor();
      return frame;
    },
  ],
  ['nanogpt-page-top', '/builds/nanogpt/', async () => null],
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
    'superposition-theory',
    '/research/superposition/',
    async (page) => {
      const frame = await live(page, 'superposition');
      await frame.locator('label[for="sp-view-theory"]').click();
      return frame;
    },
  ],
  [
    'superposition-diff',
    '/research/superposition/',
    async (page) => {
      const frame = await live(page, 'superposition');
      await frame.locator('label[for="sp-view-diff"]').click();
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
        // What reduced-motion visitors get: the static fallback, or the demo's own still presentation.
        for (const [kind, path] of [['typist', '/builds/serial-typist/'], ['grokking', '/research/grokking/'], ['explorer', '/research/causal-probe/'], ['superposition', '/research/superposition/'], ['replay', '/builds/serial-typist/'], ['nanogpt-samples', '/builds/nanogpt/']]) {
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
