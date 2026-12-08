// Interactive demos on the case-study pages: lazy loading, keyboard use, pausing, fallbacks.
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const load = (name: string) => JSON.parse(readFileSync(new URL(`../src/data/${name}`, import.meta.url), 'utf8'));
const report = load('typist-report.json');
const explorer = load('probe-explorer.json');
const curves = load('grokking-curves.json');
const phase = load('superposition-phase.json');
const steering = load('probe-steering.json');

const DEMOS = [
  { kind: 'typist', path: '/builds/serial-typist/', load: 'Load the typing analyser' },
  { kind: 'grokking', path: '/research/grokking/', load: 'Load the interactive scrubber' },
  { kind: 'explorer', path: '/research/causal-probe/', load: 'Load the interactive explorer' },
  { kind: 'superposition', path: '/research/superposition/', load: 'Load the interactive phase diagram' },
] as const;

const frame = (page: Page, kind: string) => page.locator(`[data-demo-kind="${kind}"]`);
const stage = (page: Page, kind: string) => frame(page, kind).locator('[data-demo-stage]');
const number = (value: number) => value.toLocaleString('en-GB');

function watch(page: Page) {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(String(error)));
  return errors;
}

async function open(page: Page, kind: string) {
  const demo = DEMOS.find((d) => d.kind === kind)!;
  await page.goto(demo.path);
  await frame(page, kind).scrollIntoViewIfNeeded();
  await expect(frame(page, kind)).toHaveAttribute('data-demo-state', 'live');
  return stage(page, kind);
}

test.describe('demos load lazily', () => {
  for (const demo of DEMOS) {
    test(`${demo.kind} loads only when scrolled into view`, async ({ page }) => {
      const errors = watch(page);
      const modules: string[] = [];
      page.on('request', (request) => /Demo[^/]*\.js$/.test(request.url()) && modules.push(request.url()));
      await page.goto(demo.path);
      await page.waitForLoadState('load');
      const root = frame(page, demo.kind);
      // The demo starts well below the first screen, so nothing should have been fetched yet.
      expect(await root.evaluate((el) => el.getBoundingClientRect().top > innerHeight + 200)).toBe(true);
      await page.waitForTimeout(600);
      await expect(root).toHaveAttribute('data-demo-state', 'static');
      await expect(root.locator('[data-demo-stage]')).toBeHidden();
      await expect(root.locator('[data-demo-fallback]')).toBeVisible();
      expect(modules).toEqual([]);

      await root.scrollIntoViewIfNeeded();
      await expect(root).toHaveAttribute('data-demo-state', 'live');
      await expect(root.locator('[data-demo-stage]')).toBeVisible();
      await expect(root.locator('[data-demo-fallback]')).toBeHidden();
      expect(modules).toHaveLength(1);
      expect(errors).toEqual([]);
    });
  }

  test('the home page carries no demo code', async ({ page }) => {
    const scripts: string[] = [];
    page.on('request', (request) => request.resourceType() === 'script' && scripts.push(request.url()));
    await page.goto('/');
    await page.waitForLoadState('load');
    await expect(page.locator('[data-demo-kind], [data-demo-module], [data-lazy-video]')).toHaveCount(0);
    expect(await page.content()).not.toContain('demo:ready');
    expect(scripts.filter((url) => /Demo|dom\./.test(url))).toEqual([]);
  });
});

test.describe('grokking scrubber', () => {
  test('slider, run and seed controls work from the keyboard', async ({ page }) => {
    const errors = watch(page);
    const demo = await open(page, 'grokking');
    const seed0 = curves.baseline.seeds[0];
    await expect(demo.locator('.dm-note')).toContainText(`first reaches 95% at step ${number(seed0.grokStep)}`);

    const slider = demo.getByRole('slider', { name: 'Training step (log scale)' });
    await slider.focus();
    await page.keyboard.press('Home');
    await expect(slider).toHaveAttribute('aria-valuetext', /^step 1, /);
    await page.keyboard.press('End');
    const last = seed0.steps.length - 1;
    await expect(slider).toHaveAttribute('aria-valuetext', `step ${number(seed0.steps[last])}, train 100.0%, test 100.0%`);
    await page.keyboard.press('ArrowLeft');
    await expect(slider).toHaveAttribute('aria-valuetext', new RegExp(`^step ${number(seed0.steps[last - 1])}, `));

    // Radios: arrow keys move the selection.
    await demo.locator('#grok-run-baseline').focus();
    await page.keyboard.press('ArrowRight');
    await expect(demo.locator('#grok-run-noDecay')).toBeChecked();
    await expect(demo.locator('.dm-note')).toContainText('never reaches 95%');
    await expect(demo.locator('.dm-note')).toContainText((curves.noDecay.seeds[0].finalTest * 100).toFixed(2) + '%');
    await demo.locator('#grok-seed-0').focus();
    await page.keyboard.press('ArrowRight');
    await expect(demo.locator('#grok-seed-1')).toBeChecked();
    await expect(demo.locator('.dm-note')).toContainText(`Seed ${curves.noDecay.seeds[1].seed}`);
    expect(errors).toEqual([]);
  });

  test('play runs, and stops when the demo leaves the screen', async ({ page }) => {
    const demo = await open(page, 'grokking');
    const slider = demo.getByRole('slider');
    await slider.focus();
    await page.keyboard.press('Home');
    const play = demo.getByRole('button', { name: 'Play' });
    await play.focus();
    await page.keyboard.press('Enter');
    await expect(demo.getByRole('button', { name: 'Pause' })).toBeVisible();
    await expect(slider).not.toHaveAttribute('aria-valuetext', /^step 1, /);
    await page.evaluate(() => scrollTo(0, 0));
    await expect(demo.locator('.dm-play')).toHaveText('Play');
    const stopped = await slider.getAttribute('aria-valuetext');
    await page.waitForTimeout(300);
    expect(await slider.getAttribute('aria-valuetext')).toBe(stopped);
  });

  test('table of runs and the link to the full visualiser are always there', async ({ page }) => {
    await page.goto('/research/grokking/');
    const root = frame(page, 'grokking');
    await expect(root.getByRole('link', { name: /Open full interactive visualiser/ })).toHaveAttribute('href', 'https://skape007-ult.github.io/grokking-visualiser/');
    const cells = await root.locator('tbody tr td:nth-child(3)').allTextContents();
    expect(cells).toEqual([...curves.baseline.seeds.map((s: { grokStep: number }) => number(s.grokStep)), 'never', 'never', 'never']);
    await expect(page.locator('iframe')).toHaveCount(0);
  });
});

test.describe('superposition phase diagram', () => {
  test('cells, the disagreement toggle and the sparsity slider work from the keyboard', async ({ page }) => {
    const errors = watch(page);
    const demo = await open(page, 'superposition');
    const grids = demo.getByRole('group', { name: /Phase diagram/ });
    const readout = demo.locator('.sp-readout');
    await grids.focus();
    const before = await readout.textContent();
    await page.keyboard.press('ArrowRight');
    await expect(readout).not.toHaveText(before!);
    await expect(readout).toContainText(/agree|disagree/);
    // Walk to a corner and check the read-out against the data file.
    for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowDown');
    for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowLeft');
    const empirical = phase.phase2.classNames[Number(phase.phase2.majority[0])];
    const theory = phase.phase2.classNames[Number(phase.phase2.theory[0])];
    await expect(readout).toContainText(`empirical ${empirical}`);
    await expect(readout).toContainText(`theory ${theory}`);

    const disagree = phase.phase2.grid ** 2 - phase.phase2.agreeingCells;
    const toggle = demo.getByRole('checkbox', { name: `Mark the ${disagree} cells where they disagree` });
    await toggle.focus();
    await page.keyboard.press('Space');
    await expect(demo.locator('.sp-grids')).toHaveClass(/sp-grids--diff/);
    expect(await demo.locator('.sp-grid').first().locator('.sp-diff').count()).toBe(disagree);

    const slider = demo.getByRole('slider', { name: 'Sparsity S' });
    await slider.focus();
    await page.keyboard.press('End');
    const lastRow = phase.phase1.summary[phase.phase1.summary.length - 1];
    await expect(demo.locator('#sp-bar-readout')).toContainText(`sparsity S ${lastRow.sparsity}`);
    await expect(demo.locator('#sp-bar-readout')).toContainText(lastRow.represented.join(' / '));
    await expect(demo.locator('.sp-bar')).toHaveCount(phase.phase1.n);
    expect(errors).toEqual([]);
  });
});

test.describe('shortcut explorer', () => {
  test('steps through stored predictions and hides the premise from the keyboard', async ({ page }) => {
    const errors = watch(page);
    const demo = await open(page, 'explorer');
    const items = explorer.sample.items;
    await expect(demo.locator('.ex-count')).toContainText(`Item 1 of ${items.length}`);
    await expect(demo.locator('.ex-text').first()).toHaveText(items[0].premise);

    const toggle = demo.getByRole('checkbox', { name: 'Hide the premise' });
    await toggle.focus();
    await page.keyboard.press('Space');
    await expect(demo.locator('.ex-text').first()).toHaveText('Hidden. The classifier below never sees the premise.');
    await expect(demo.locator('.ex-result')).toContainText(items[0].label === items[0].prediction ? '✓ match' : '× miss');

    await demo.getByRole('button', { name: 'Next →' }).focus();
    await page.keyboard.press('Enter');
    await expect(demo.locator('.ex-count')).toContainText(`Item 2 of ${items.length}`);
    await expect(demo.locator('.ex-text').nth(1)).toHaveText(items[1].hypothesis);
    await page.keyboard.press('ArrowRight');
    await expect(demo.locator('.ex-count')).toContainText(`Item 3 of ${items.length}`);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(demo.getByRole('button', { name: '← Previous' })).toBeDisabled();

    // Every stored outcome is reachable, and the tally on the page is the tally of the data.
    const misses = items.filter((item: { label: number; prediction: number }) => item.label !== item.prediction).length;
    await expect(demo.locator('.ex-mark--miss')).toHaveCount(misses);
    expect(items.length - misses).toBe(explorer.sample.correct);
    const miss = items.findIndex((item: { label: number; prediction: number }) => item.label !== item.prediction);
    await demo.getByRole('button', { name: `Item ${miss + 1}: prediction misses the label` }).focus();
    await page.keyboard.press('Enter');
    await expect(demo.locator('.ex-result')).toContainText('× miss');
    await expect(frame(page, 'explorer').locator('.ex-tally')).toContainText(`${explorer.sample.correct} of ${items.length}`);
    expect(errors).toEqual([]);
  });

  test('charts keep their numbers in tables and show read-outs on hover', async ({ page }) => {
    await page.goto('/research/causal-probe/');
    await expect(page.locator('.db__row:not(.db__row--axis)')).toHaveCount(8);
    const summary = page.locator('summary', { hasText: 'Table of all 14 rows' });
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#demo-verdict-title').locator('xpath=ancestor::section').locator('tbody tr')).toHaveCount(14);

    await expect(page.locator('.rk__dot')).toHaveCount(steering.summary.n_comparisons);
    await expect(page.locator('.rk__col--first .rk__dot')).toHaveCount(steering.summary.n_rank_1_in_absolute_slope);
    const dot = page.locator('.rk__col--first .rk__dot').first();
    await dot.scrollIntoViewIfNeeded();
    await dot.hover();
    await expect(page.locator('[data-chart-tip]')).toBeVisible();
    await expect(page.locator('[data-chart-tip]')).toContainText('Rank 1 of 21');
  });
});

test.describe('serial typist', () => {
  test('typing is analysed in the page and nothing is sent', async ({ page }) => {
    const errors = watch(page);
    const demo = await open(page, 'typist');
    await page.waitForLoadState('networkidle');
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));

    await expect(demo.locator('.ty-fingering')).toHaveText('Assumes standard fingering. The full rig identifies the actual finger with a camera (84.8% per keystroke, 97% hand-level).');
    await expect(demo.locator('.ty-privacy')).toContainText('Nothing you type is stored or sent anywhere');
    await expect(demo.locator('.ty-results')).toBeHidden();

    const box = demo.getByRole('textbox', { name: 'Typing area' });
    await box.focus();
    const url = page.url();
    await page.keyboard.type('the quick brown fox jumps over the lazy dog', { delay: 25 });
    // Letters that are site shortcuts elsewhere (j, k, g, ?) must do nothing but type.
    expect(page.url()).toBe(url);
    await expect(box).toHaveValue('the quick brown fox jumps over the lazy dog');
    await expect(demo.locator('.ty-results')).toBeVisible();

    const stats = demo.locator('.ty-stat');
    await expect(stats).toHaveCount(4);
    expect(Number((await stats.nth(0).locator('b').textContent())!.replace(/,/g, ''))).toBeGreaterThan(0);
    await expect(stats.nth(2).locator('b')).toHaveText(/^\d+%$/);
    await expect(stats.nth(3).locator('small')).toContainText('43 key presses');
    // Heatmap, slowest keys, key pairs and the finger relationships are all filled in.
    expect(await demo.locator('.ty-key:not([data-heat="0"])').count()).toBeGreaterThan(20);
    await expect(demo.locator('.ty-list li')).toHaveCount(6);
    expect(await demo.locator('table').first().locator('tbody tr').count()).toBeGreaterThan(0);
    const relationships = demo.locator('table').nth(1).locator('tbody tr');
    await expect(relationships).toHaveCount(3);
    await expect(relationships.nth(0)).toContainText('Same finger');
    // 35 letters, so 34 consecutive letter pairs (spaces are skipped, as in analyze.py), all classified.
    const counts = await relationships.locator('td:last-child').allTextContents();
    expect(counts.map(Number).reduce((a, b) => a + b, 0)).toBe(34);

    await demo.getByRole('button', { name: 'Reset' }).focus();
    await page.keyboard.press('Enter');
    await expect(box).toHaveValue('');
    await expect(box).toBeFocused();
    await expect(demo.locator('.ty-results')).toBeHidden();
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('replaying the recorded session reproduces the stored report', async ({ page }) => {
    const demo = await open(page, 'typist');
    await demo.locator('#ty-mode-type').focus();
    await page.keyboard.press('ArrowRight');
    await expect(demo.locator('#ty-mode-replay')).toBeChecked();
    await expect(demo.locator('.ty-fingering')).toContainText('identified by the camera pipeline');
    const { wpm } = report.timing;
    const stats = demo.locator('.ty-stat');
    await expect(stats.nth(0).locator('b')).toHaveText(wpm.burst.toFixed(1));
    await expect(stats.nth(1).locator('b')).toHaveText([wpm.raw, wpm.active, wpm.peak].map((value) => String(Math.round(value))));
    await expect(stats.nth(3).locator('small')).toContainText(`${report.timing.total_presses} key presses`);
    const counts = report.bigrams.category_counts;
    const rows = demo.locator('table').nth(1).locator('tbody tr');
    await expect(rows.nth(0).locator('td').last()).toHaveText(String(counts.same_finger));
    await expect(rows.nth(1).locator('td').last()).toHaveText(String(counts.same_hand_diff_finger));
    await expect(rows.nth(2).locator('td').last()).toHaveText(String(counts.cross_hand));

    // Real-time playback can be started and skipped from the keyboard, and stops off-screen.
    const playback = demo.getByRole('button', { name: 'Play back in real time' });
    await playback.focus();
    await page.keyboard.press('Enter');
    await expect(demo.getByRole('button', { name: 'Skip to the end' })).toBeVisible();
    await page.evaluate(() => scrollTo(0, 0));
    await expect(demo.locator('.ty-actions button').last()).toHaveText('Play back in real time');
    await expect(stats.nth(0).locator('b')).toHaveText(wpm.burst.toFixed(1));
  });

  test('video is lazy, muted, looping and inline, with a poster', async ({ page }) => {
    const media: string[] = [];
    page.on('request', (request) => /\.mp4/.test(request.url()) && media.push(request.url()));
    await page.goto('/builds/serial-typist/');
    await page.waitForLoadState('load');
    const video = page.locator('video[data-lazy-video]');
    await expect(video).toHaveAttribute('preload', 'none');
    await expect(video).toHaveAttribute('poster', '/typist-demo-poster.jpg');
    for (const attribute of ['muted', 'loop', 'playsinline', 'controls']) await expect(video).toHaveAttribute(attribute, '');
    // Until it nears the screen the video has no source at all, so nothing can be fetched.
    await expect(video.locator('source')).not.toHaveAttribute('src', /.+/);
    await page.waitForTimeout(500);
    expect(media).toEqual([]);
    expect((await page.request.get('/typist-demo-poster.jpg')).status()).toBe(200);
    expect((await page.request.head('/typist-demo.mp4')).status()).toBe(200);

    await video.scrollIntoViewIfNeeded();
    await expect(video.locator('source')).toHaveAttribute('src', '/typist-demo.mp4');
    // Plays once visible (or, in a browser build without the codec, reports that it has no source).
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => !v.paused || v.networkState === v.NETWORK_NO_SOURCE)).toBe(true);
    await page.evaluate(() => scrollTo(0, 0));
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  });
});

// Puts a live demo into a used state and scans the whole page.
async function scan(page: Page, kind: string) {
  if (kind === 'typist') {
    await page.getByRole('textbox', { name: 'Typing area' }).focus();
    await page.keyboard.type('the quick brown fox', { delay: 20 });
  }
  if (kind === 'superposition') await page.getByRole('checkbox', { name: /Mark the/ }).check();
  for (const summary of await page.locator('.dm-details summary').all()) await summary.click();
  await page.waitForTimeout(300);
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
}

test.describe('demo pages pass axe with the demos running', () => {
  // In Playwright's Firefox build the page itself crashes part-way through this scan (inside axe's
  // aria, target-size and hidden-content rules) whenever a demo is live under normal motion, with
  // or without the demo's content. The demos work there, and the same scan passes in Firefox under
  // reduced motion (see below) and for the static pages (a11y.spec.ts). Tracked in TODO.md.
  test.fixme(({ browserName }) => browserName === 'firefox', 'axe crashes the page in the Firefox test build');

  for (const demo of DEMOS) {
    test(`${demo.path}`, async ({ page }) => {
      await open(page, demo.kind);
      expect(await scan(page, demo.kind)).toEqual([]);
    });
  }

  test('no horizontal scroll with the demos running at phone width', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    for (const demo of DEMOS) {
      await open(page, demo.kind);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), demo.path).toBeLessThanOrEqual(0);
    }
  });
});

test.describe('demos with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const demo of DEMOS) {
    test(`${demo.kind} keeps its static fallback until asked`, async ({ page }) => {
      const errors = watch(page);
      const modules: string[] = [];
      page.on('request', (request) => /Demo[^/]*\.js$/.test(request.url()) && modules.push(request.url()));
      await page.goto(demo.path);
      const root = frame(page, demo.kind);
      await root.scrollIntoViewIfNeeded();
      await page.waitForTimeout(600);
      await expect(root).toHaveAttribute('data-demo-state', 'static');
      await expect(root.locator('[data-demo-fallback]')).toBeVisible();
      expect(modules).toEqual([]);

      const button = root.getByRole('button', { name: demo.load });
      await button.focus();
      await page.keyboard.press('Enter');
      await expect(root).toHaveAttribute('data-demo-state', 'live');
      // Focus moves into the demo instead of being lost with the button.
      expect(await root.locator('[data-demo-stage]').evaluate((el) => el.contains(document.activeElement))).toBe(true);
      // Nothing in a demo moves on its own for these visitors.
      await expect(root.getByRole('button', { name: /^Play/ })).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }

  for (const demo of DEMOS) {
    test(`${demo.path} passes axe with its demo loaded`, async ({ page }) => {
      await page.goto(demo.path);
      await frame(page, demo.kind).getByRole('button', { name: demo.load }).click();
      await expect(frame(page, demo.kind)).toHaveAttribute('data-demo-state', 'live');
      expect(await scan(page, demo.kind)).toEqual([]);
    });
  }

  test('video does not autoplay', async ({ page }) => {
    await page.goto('/builds/serial-typist/');
    const video = page.locator('video[data-lazy-video]');
    await video.scrollIntoViewIfNeeded();
    await expect(video.locator('source')).toHaveAttribute('src', '/typist-demo.mp4');
    await page.waitForTimeout(800);
    expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    await expect(video).toHaveAttribute('controls', '');
  });
});

test.describe('demos without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const demo of DEMOS) {
    test(`${demo.kind} shows its static fallback`, async ({ page }) => {
      await page.goto(demo.path);
      const root = frame(page, demo.kind);
      await expect(root.locator('[data-demo-fallback]')).toBeVisible();
      await expect(root.locator('[data-demo-stage]')).toBeHidden();
      await expect(root.locator('[data-demo-load]')).toBeHidden();
      if (demo.kind === 'explorer') {
        await expect(root.locator('.ex-static .ex-text').first()).toHaveText(explorer.sample.items[0].premise);
        await expect(page.locator('.db__row:not(.db__row--axis)')).toHaveCount(8);
        await expect(page.locator('.rk__dot')).toHaveCount(steering.summary.n_comparisons);
      } else {
        const image = root.locator('[data-demo-fallback] img');
        await image.scrollIntoViewIfNeeded();
        await expect(image).toBeVisible();
        await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
      }
      if (demo.kind === 'grokking') await expect(root.getByRole('link', { name: /Open full interactive visualiser/ })).toBeVisible();
      if (demo.kind === 'typist') {
        await expect(root.locator('.ty-fingering')).toContainText('Assumes standard fingering.');
        // The script-driven video is hidden; a plain one with its source takes its place.
        await expect(page.locator('video[data-lazy-video]')).toBeHidden();
        const plain = page.locator('video:not([data-lazy-video])');
        await expect(plain).toBeVisible();
        await expect(plain).toHaveAttribute('controls', '');
        await expect(plain).toHaveAttribute('preload', 'none');
        await expect(plain.locator('source')).toHaveAttribute('src', '/typist-demo.mp4');
      }
    });
  }
});
