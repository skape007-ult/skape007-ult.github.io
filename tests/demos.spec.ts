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
const session = load('typist-session.json');
const demoFile = (name: string) => JSON.parse(readFileSync(new URL(`../public/demos/${name}`, import.meta.url), 'utf8'));
const embeddings = demoFile('grokking-embeddings.json');
const samples = demoFile('nanogpt-samples.json');
const vocab = demoFile('nanogpt-vocab.json');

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
    const note = demo.locator('.dm-note').first();
    await expect(note).toContainText(`first reaches 95% at step ${number(seed0.grokStep)}`);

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
    await expect(note).toContainText('never reaches 95%');
    await expect(note).toContainText((curves.noDecay.seeds[0].finalTest * 100).toFixed(2) + '%');
    await demo.locator('#grok-seed-0').focus();
    await page.keyboard.press('ArrowRight');
    await expect(demo.locator('#grok-seed-1')).toBeChecked();
    await expect(note).toContainText(`Seed ${curves.noDecay.seeds[1].seed}`);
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
    await expect(readout).toContainText(`trained ${empirical}`);
    await expect(readout).toContainText(`theory ${theory}`);

    // One grid, three views: trained models, theory, and only the cells where they disagree.
    const disagree = phase.phase2.grid ** 2 - phase.phase2.agreeingCells;
    const grid = demo.locator('.sp-grids');
    await expect(grid).toHaveAttribute('data-view', 'trained');
    await expect(demo.locator('.sp-grid')).toHaveCount(1);
    await demo.getByRole('radio', { name: 'Trained' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(demo.getByRole('radio', { name: 'Theory' })).toBeChecked();
    await expect(grid).toHaveAttribute('data-view', 'theory');
    const theoryCells = await demo.locator('.sp-grid rect').evaluateAll((rects) => rects.map((rect) => /^sp-c(\d)/.exec(rect.getAttribute('class') ?? '')?.[1]).filter(Boolean));
    expect(theoryCells.sort().join('')).toBe([...phase.phase2.theory].sort().join(''));
    await page.keyboard.press('ArrowRight');
    await expect(demo.getByRole('radio', { name: `Disagreements (${disagree})` })).toBeChecked();
    await expect(grid).toHaveAttribute('data-view', 'diff');
    await expect(demo.locator('.sp-grid .sp-same')).toHaveCount(phase.phase2.agreeingCells);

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

  test('replay plays back what the visitor typed, with the text appearing', async ({ page }) => {
    const demo = await open(page, 'typist');
    const replayMode = demo.locator('label[for="ty-mode-replay"]');
    const screen = demo.locator('.ty-typed__text--own');

    // Nothing typed yet: nothing to replay, and no recorded session stands in for it.
    await replayMode.click();
    await expect(demo.locator('#ty-replay-note')).toContainText('Nothing to replay yet');
    await expect(screen).toBeHidden();
    await expect(demo.locator('.ty-results')).toBeHidden();

    await demo.locator('label[for="ty-mode-type"]').click();
    const box = demo.getByRole('textbox', { name: 'Typing area' });
    await box.focus();
    await page.keyboard.type('helo', { delay: 120 });
    await page.keyboard.press('Backspace', { delay: 60 });
    await page.keyboard.type('lo wor', { delay: 120 });
    await expect(box).toHaveValue('hello wor');

    await demo.locator('#ty-mode-type').focus();
    await page.keyboard.press('ArrowRight');
    await expect(demo.locator('#ty-mode-replay')).toBeChecked();
    await expect(demo.locator('#ty-replay-note')).toContainText('Your 11 key presses');
    const chars = screen.locator('.ty-typed__chars');
    // Playback starts on its own and passes through a partial text before it finishes.
    await expect(demo.getByRole('button', { name: 'Skip to the end' })).toBeVisible();
    await expect.poll(async () => (await chars.textContent())!.length).toBeLessThan(9);
    await expect(chars).toHaveText('hello wor');
    await expect(screen.locator('.ty-caret')).toBeVisible();
    const again = demo.getByRole('button', { name: 'Play again' });
    await expect(again).toBeVisible();
    await expect(demo.locator('.ty-stat').nth(3).locator('small')).toContainText('11 key presses');

    // It can be replayed and skipped from the keyboard, and stops off-screen.
    await again.focus();
    await page.keyboard.press('Enter');
    await expect(demo.getByRole('button', { name: 'Skip to the end' })).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(chars).toHaveText('hello wor');
    await again.click();
    await page.evaluate(() => scrollTo(0, 0));
    await expect(chars).toHaveText('hello wor');
    await expect(demo.locator('.ty-actions button').last()).toHaveText('Play again');

    // Going back keeps the text, and more typing extends the next replay.
    await demo.scrollIntoViewIfNeeded();
    await demo.locator('label[for="ty-mode-type"]').click();
    await expect(box).toHaveValue('hello wor');
    await box.focus();
    await page.keyboard.type('ld', { delay: 60 });
    await replayMode.click();
    await expect(demo.locator('#ty-replay-note')).toContainText('Your 13 key presses');
    await expect(chars).toHaveText('hello world');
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
  if (kind === 'superposition') await page.locator('label[for="sp-view-diff"]').click();
  for (const summary of await page.locator('.dm-details summary').all()) await summary.click();
  await page.waitForTimeout(300);
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
}

test.describe('demo pages pass axe with the demos running', () => {
  // In Playwright's Firefox build the page itself crashes part-way through this scan (inside axe's
  // aria, target-size and hidden-content rules) when a demo is live: every time under normal
  // motion, and in roughly one run in three under reduced motion. The demos themselves work
  // there, the same scans run in Chromium and WebKit, and the static pages scan cleanly in
  // Firefox (a11y.spec.ts). Tracked in TODO.md.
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
    test(`${demo.path} passes axe with its demo loaded`, async ({ page, browserName }) => {
      // The same crash inside axe as above; with more of each page live it is no longer rare here.
      test.fixme(browserName === 'firefox', 'axe crashes the page in the Firefox test build');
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

// What the recorded session typed, rebuilt from the key log exactly as the page does.
const finalText = (() => {
  let text = '';
  for (const [, down, key] of session.events as [number, number, string][]) {
    if (down !== 1) continue;
    if (key === 'backspace') text = text.slice(0, -1);
    else if (key === 'space') text += ' ';
    else if (key === 'enter') text += '\n';
    else if (key.length === 1) text += key;
  }
  return text;
})();
const presses = (session.events as [number, number, string][]).filter(([, down]) => down === 1).length;

test.describe('serial typist replay text', () => {
  test('the typed text follows the scrubber, from the keyboard', async ({ page }) => {
    const errors = watch(page);
    await page.goto('/builds/serial-typist/');
    const replay = frame(page, 'replay');
    await replay.scrollIntoViewIfNeeded();
    await expect(replay).toHaveAttribute('data-demo-state', 'live');
    const slider = replay.getByRole('slider', { name: 'Position in the session' });
    const text = replay.locator('.ty-typed__chars');
    const readout = replay.locator('#ty-replay-readout');

    // Stop playback first so the position only changes when asked.
    const toggle = replay.locator('.dm-play');
    // Playback starts on its own once the demo is on screen; wait for that before pausing it.
    await expect(toggle).toHaveText('Pause');
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveText('Play');
    await slider.focus();
    await page.keyboard.press('Home');
    await expect(text).toHaveText('');
    await expect(readout).toContainText(`0 of ${presses} key presses`);
    await page.keyboard.press('End');
    expect(await text.evaluate((el) => el.textContent)).toBe(finalText);
    await expect(readout).toContainText(`${presses} of ${presses} key presses`);
    await expect(replay.locator('.ty-caret')).toBeVisible();

    // Speed is a radio group: arrow keys change it, and the video follows.
    await replay.locator('#ty-speed-1').focus();
    await page.keyboard.press('ArrowRight');
    await expect(replay.locator('#ty-speed-2')).toBeChecked();
    expect(await page.locator('video[data-replay-video]').evaluate((v: HTMLVideoElement) => v.playbackRate)).toBe(2);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(replay.locator('#ty-speed-0\\.5')).toBeChecked();
    expect(errors).toEqual([]);
  });

  test('play advances the text and stops off-screen', async ({ page }) => {
    await page.goto('/builds/serial-typist/');
    const replay = frame(page, 'replay');
    await replay.scrollIntoViewIfNeeded();
    await expect(replay).toHaveAttribute('data-demo-state', 'live');
    const slider = replay.getByRole('slider', { name: 'Position in the session' });
    await expect(replay.locator('.dm-play')).toHaveText('Pause');
    await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(0);
    await page.evaluate(() => scrollTo(0, 0));
    await expect(replay.locator('.dm-play')).toHaveText('Play');
    const stopped = await slider.inputValue();
    await page.waitForTimeout(300);
    expect(await slider.inputValue()).toBe(stopped);
  });
});

test.describe('serial typist replay text with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('shows the final text and a scrubber, with nothing playing', async ({ page }) => {
    const errors = watch(page);
    await page.goto('/builds/serial-typist/');
    const replay = frame(page, 'replay');
    await replay.scrollIntoViewIfNeeded();
    await expect(replay).toHaveAttribute('data-demo-state', 'live');
    expect(await replay.locator('.ty-typed__chars').evaluate((el) => el.textContent)).toBe(finalText);
    await expect(replay.getByRole('slider', { name: 'Position in the session' })).toBeVisible();
    await expect(replay.locator('.dm-play')).toBeHidden();
    await expect(replay.locator('fieldset.dm-seg')).toBeHidden();
    expect(await replay.locator('.ty-caret').evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
    await page.waitForTimeout(500);
    expect(await page.locator('video[data-replay-video]').evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    expect(errors).toEqual([]);
  });
});

test.describe('serial typist replay text without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('shows the final text', async ({ page }) => {
    await page.goto('/builds/serial-typist/');
    expect(await page.locator('.ty-typed__fallback .ty-typed__text').evaluate((el) => el.textContent)).toBe(finalText);
  });
});

test.describe('grokking embeddings', () => {
  test('load with the demo and follow the slider for both runs', async ({ page }) => {
    const errors = watch(page);
    const fetched: string[] = [];
    page.on('request', (request) => /grokking-embeddings/.test(request.url()) && fetched.push(request.url()));
    await page.goto('/research/grokking/');
    await page.waitForLoadState('load');
    await page.waitForTimeout(400);
    expect(fetched).toEqual([]);

    const demo = await open(page, 'grokking');
    await expect(demo).toHaveAttribute('data-embeddings', 'ready');
    expect(fetched).toHaveLength(1);
    const panels = demo.locator('.gk-panel');
    await expect(panels).toHaveCount(2);
    await expect(panels.nth(0)).toContainText('Weight decay 1.0');
    await expect(panels.nth(1)).toContainText('Weight decay 0');
    for (const index of [0, 1]) await expect(panels.nth(index).locator('.gk-emb__dot')).toHaveCount(embeddings.p);

    const slider = demo.getByRole('slider', { name: 'Training step (log scale)' });
    await slider.focus();
    await page.keyboard.press('End');
    const last = (run: { steps: number[] }) => `snapshot at step ${number(run.steps[run.steps.length - 1])}`;
    await expect(panels.nth(0).locator('.gk-emb__status')).toContainText(last(embeddings.baseline));
    await expect(panels.nth(1).locator('.gk-emb__status')).toContainText(last(embeddings.noDecay));
    const end = await panels.nth(0).locator('.gk-emb__dot').first().getAttribute('cx');
    await page.keyboard.press('Home');
    await expect(panels.nth(0).locator('.gk-emb__status')).toContainText(`snapshot at step ${number(embeddings.baseline.steps[0])}`);
    expect(await panels.nth(0).locator('.gk-emb__dot').first().getAttribute('cx')).not.toBe(end);
    expect(errors).toEqual([]);
  });
});

const NANOGPT = '/builds/nanogpt/';
const NG_KINDS = ['nanogpt-tokens', 'nanogpt-samples', 'nanogpt-live'] as const;
const firstSample = samples.samples.find((s: { prompt: number; temperature: number; seed: number }) => s.prompt === 0 && s.temperature === 0.8 && s.seed === 1);

async function openNanogpt(page: Page, kind: (typeof NG_KINDS)[number]) {
  await page.goto(NANOGPT);
  await frame(page, kind).scrollIntoViewIfNeeded();
  await expect(frame(page, kind)).toHaveAttribute('data-demo-state', 'live');
  return stage(page, kind);
}

test.describe('nanoGPT page', () => {
  test('nothing for the demos is fetched until they are reached', async ({ page }) => {
    const fetched: string[] = [];
    page.on('request', (request) => /\/demos\/nanogpt|Nanogpt[^/]*\.js$|nanogpt-worker/.test(request.url()) && fetched.push(request.url()));
    await page.goto(NANOGPT);
    await page.waitForLoadState('load');
    await page.waitForTimeout(500);
    expect(fetched).toEqual([]);
    for (const kind of NG_KINDS) await expect(frame(page, kind)).toHaveAttribute('data-demo-state', 'static');
  });

  test('tokenizer playground splits a typed sentence both ways', async ({ page }) => {
    const errors = watch(page);
    const demo = await openNanogpt(page, 'nanogpt-tokens');
    await expect(demo).toHaveAttribute('data-vocab', 'ready');
    const box = demo.getByRole('textbox', { name: 'Your sentence' });
    const panels = demo.locator('.ng-panel');
    await box.focus();
    const url = page.url();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type("Jim, where's my stapler? gk");
    // Letters that are site shortcuts elsewhere must only type.
    expect(page.url()).toBe(url);
    expect(await panels.nth(0).locator('.ng-tok').allTextContents()).toEqual(['Jim,', "where's", 'my', 'stapler?', 'gk'].map((t) => (new Set(vocab.old.words).has(t) ? t : `${t} (unknown)`)));
    expect(await panels.nth(1).locator('.ng-tok').allTextContents()).toEqual(['jim', ',', "where's", 'my', 'stapler', '?', 'gk'].map((t) => (new Set(vocab.new.words).has(t) ? t : `${t} (unknown)`)));
    const unknownNew = ['jim', ',', "where's", 'my', 'stapler', '?', 'gk'].filter((t) => !vocab.new.words.includes(t)).length;
    await expect(panels.nth(1).locator('.dm-readout')).toContainText(`${unknownNew} of 7 tokens unknown`);
    await expect(panels.nth(1).locator('.ng-tok--unk')).toHaveCount(unknownNew);
    expect(errors).toEqual([]);
  });

  test('sample browser shows the stored replies, chosen from the keyboard', async ({ page }) => {
    const errors = watch(page);
    const demo = await openNanogpt(page, 'nanogpt-samples');
    await expect(demo).toHaveAttribute('data-samples', 'ready');
    await expect(demo.locator('.ng-badge')).toHaveText('Unedited model output');
    const reply = demo.locator('.ng-line--model .dm-sr');
    await expect(reply).toHaveText(firstSample.text);
    // The visible copy is typed out and ends as the same text.
    await expect(demo.locator('.ng-line--model [aria-hidden="true"]').first()).toHaveText(firstSample.text, { timeout: 15_000 });

    await demo.locator('#ng-prompt-0').focus();
    await page.keyboard.press('ArrowRight');
    await demo.locator('#ng-temp-0\\.8').focus();
    await page.keyboard.press('ArrowRight');
    await demo.locator('#ng-seed-1').focus();
    await page.keyboard.press('ArrowRight');
    const picked = samples.samples.find((s: { prompt: number; temperature: number; seed: number }) => s.prompt === 1 && s.temperature === 1.1 && s.seed === 2);
    await expect(reply).toHaveText(picked.text);
    await expect(demo.locator('.ng-line').first()).toContainText(samples.prompts[1].message);
    await demo.getByRole('button', { name: 'Replay' }).focus();
    await page.keyboard.press('Enter');
    await expect(demo.locator('.ng-line--model [aria-hidden="true"]').first()).toHaveText(picked.text, { timeout: 15_000 });
    expect(errors).toEqual([]);
  });

  test('every stored sample is in the table, and none is a training line', async ({ page }) => {
    await page.goto(NANOGPT);
    const rows = frame(page, 'nanogpt-samples').locator('table tbody tr');
    await expect(rows).toHaveCount(samples.total);
    const replies = await rows.locator('td:last-child').allTextContents();
    expect(replies).toEqual(samples.samples.map((s: { text?: string; excluded?: boolean }) => (s.excluded ? 'Left out: repeats 8 or more consecutive words from the transcripts' : s.text || '(empty reply)')));
    expect(samples.samples.filter((s: { excluded?: boolean }) => s.excluded)).toHaveLength(samples.excluded);
  });

  test('the model loads only on request and writes a reply', async ({ page }) => {
    test.slow();
    const errors = watch(page);
    const weights: string[] = [];
    page.on('request', (request) => /nanogpt-(model|ngrams)|nanogpt-worker/.test(request.url()) && weights.push(request.url()));
    const demo = await openNanogpt(page, 'nanogpt-live');
    const load = demo.getByRole('button', { name: /^Load the model \(\d+\.\d MB\)$/ });
    await expect(load).toBeVisible();
    await page.waitForTimeout(400);
    expect(weights).toEqual([]);

    await load.focus();
    await page.keyboard.press('Enter');
    await expect(demo).toHaveAttribute('data-model', 'ready', { timeout: 60_000 });
    expect(weights.some((url) => url.endsWith('nanogpt-model.bin'))).toBe(true);
    await expect(demo.getByRole('textbox', { name: 'Your line' })).toBeFocused();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('Dwight, where is my zzyzx stapler?');
    await page.keyboard.press('Enter');
    const status = demo.locator('#ng-status');
    await expect(status).toContainText(/\d+ tokens in/, { timeout: 60_000 });
    await expect(status).toContainText('Not in the vocabulary, so sent as <UNK>: zzyzx.');
    expect((await demo.locator('#ng-reply').textContent())!.length).toBeGreaterThan(0);
    await expect(demo.locator('.ng-line').first()).toHaveText('Jim: Dwight, where is my zzyzx stapler?');
    expect(errors).toEqual([]);
  });

  test('loss chart keeps its numbers in a table and shows read-outs on hover', async ({ page }) => {
    await page.goto(NANOGPT);
    const section = page.locator('#ng-loss-title').locator('xpath=ancestor::section');
    await section.locator('summary').click();
    await expect(section.locator('tbody tr')).toHaveCount(10);
    await expect(section).toContainText('The v3 training log was not kept');
    await expect(section).not.toContainText('TODO');
    const dot = section.locator('circle[data-tip]').nth(6);
    await dot.scrollIntoViewIfNeeded();
    await dot.hover();
    await expect(page.locator('[data-chart-tip]')).toContainText('loss at step 3,000');
  });

  test('no horizontal scroll with the demos running at phone width', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    for (const kind of NG_KINDS) await openNanogpt(page, kind);
    for (const kind of NG_KINDS) await frame(page, kind).scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test('passes axe with the demos running', async ({ page, browserName }) => {
    test.fixme(browserName === 'firefox', 'axe crashes the page in the Firefox test build');
    await page.goto(NANOGPT);
    for (const kind of NG_KINDS) {
      await frame(page, kind).scrollIntoViewIfNeeded();
      await expect(frame(page, kind)).toHaveAttribute('data-demo-state', 'live');
    }
    await expect(stage(page, 'nanogpt-samples')).toHaveAttribute('data-samples', 'ready');
    await expect(stage(page, 'nanogpt-tokens')).toHaveAttribute('data-vocab', 'ready');
    for (const summary of await page.locator('.dm-details summary').all()) await summary.click();
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
  });
});

test.describe('nanoGPT page with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('demos mount, and replies appear whole with no typing animation', async ({ page }) => {
    const errors = watch(page);
    const demo = await openNanogpt(page, 'nanogpt-samples');
    await expect(demo).toHaveAttribute('data-samples', 'ready');
    await expect(demo.locator('.ng-line--model [aria-hidden="true"]').first()).toHaveText(firstSample.text, { timeout: 1000 });
    await expect(demo.getByRole('button', { name: 'Replay' })).toBeHidden();
    await expect(demo.locator('.ty-caret')).toBeHidden();
    await frame(page, 'nanogpt-tokens').scrollIntoViewIfNeeded();
    await expect(frame(page, 'nanogpt-tokens')).toHaveAttribute('data-demo-state', 'live');
    expect(errors).toEqual([]);
  });
});

test.describe('nanoGPT page without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('shows the example split, a stored reply, the loss table and the full sample table', async ({ page }) => {
    await page.goto(NANOGPT);
    const tokens = frame(page, 'nanogpt-tokens');
    await expect(tokens.locator('[data-demo-fallback]')).toBeVisible();
    await expect(tokens.locator('.ng-panel')).toHaveCount(2);
    expect(await tokens.locator('.ng-panel').nth(0).locator('.ng-tok--unk').count()).toBeGreaterThan(0);
    const browser = frame(page, 'nanogpt-samples');
    await expect(browser.locator('[data-demo-fallback] .ng-line--model')).toContainText(firstSample.text);
    await expect(browser.locator('table tbody tr')).toHaveCount(samples.total);
    await expect(frame(page, 'nanogpt-live').locator('[data-demo-fallback]')).toContainText('This part needs JavaScript.');
    await expect(page.locator('#ng-loss-title').locator('xpath=ancestor::section').locator('svg')).toBeVisible();
  });
});
