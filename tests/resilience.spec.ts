import { expect, test } from '@playwright/test';
import { PAGES } from './pages';

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('home keeps all content, links and final readouts', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sahil Paliwal');
    await expect(page.locator('.hero__poster')).toBeVisible();
    expect(await page.locator('.hero__poster').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await expect(page.locator('[data-field]')).not.toHaveAttribute('data-live', 'true');

    await expect(page.locator('.hero__actions').getByRole('link', { name: 'sahil.paliwal@mail.utoronto.ca' })).toBeVisible();
    await expect(page.locator('.footer__email a')).toHaveText('sahil.paliwal@mail.utoronto.ca');
    await expect(page.locator('.hero__actions a[href="/Sahil_Paliwal_CV.pdf"]')).toBeVisible();
    await expect(page.locator('.footer a[href="https://github.com/skape007-ult"]')).toBeVisible();

    const values = await page.locator('[data-readout-value]').allTextContents();
    expect(values).toEqual(['0.895', '4 / 32', '86%', '4,216–9,868', '0.86', '86.9%']);
    await expect(page.locator('.row__value').first()).toHaveText('84.8%');
    await expect(page.locator('[data-readout][data-armed]')).toHaveCount(0);

    for (const id of ['research', 'projects', 'now', 'timeline', 'about', 'writing']) {
      await expect(page.locator(`#${id}`)).toBeVisible();
    }
    await expect(page.locator('[data-js-only]').first()).toBeHidden();
  });

  test('bio toggle and mobile menu still work', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByText('Long', { exact: true }).click();
    await expect(page.locator('p[data-bio="long"]')).toBeVisible();
    await page.getByText('Menu', { exact: true }).click();
    await expect(page.locator('.nav__menu-panel a', { hasText: 'Research' })).toBeVisible();
  });

  test('case studies and 404 render', async ({ page }) => {
    for (const path of PAGES.slice(1)) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    }
    await page.goto('/research/grokking/');
    await expect(page.locator('.demo a')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Load interactive demo' })).toBeHidden();
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('no shader, no count-up, no view-transition animation', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('load');
    await page.waitForTimeout(2500);
    await expect(page.locator('[data-field]')).not.toHaveAttribute('data-live', 'true');
    await expect(page.locator('.hero__poster')).toBeVisible();
    await expect(page.locator('[data-readout][data-armed]')).toHaveCount(0);

    await page.locator('#research').scrollIntoViewIfNeeded();
    expect(await page.locator('[data-readout-value]').first().textContent()).toBe('0.895');

    const state = await page.evaluate(() => ({
      smooth: getComputedStyle(document.documentElement).scrollBehavior,
      ping: getComputedStyle(document.querySelector('.hero__dot')!, '::after').animationName,
      // Every @view-transition rule must sit inside the no-preference media query.
      unguarded: Array.from(document.styleSheets)
        .flatMap((sheet) => Array.from(sheet.cssRules))
        .filter((rule) => rule.cssText.startsWith('@view-transition')).length,
    }));
    expect(state.smooth).toBe('auto');
    expect(state.ping).toBe('none');
    expect(state.unguarded).toBe(0);
  });
});

test.describe('hero shader', () => {
  test('lazy canvas goes live, then stops when scrolled away', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'WebGL2 availability in headless WebKit and Firefox varies by machine');
    await page.addInitScript(() => {
      // Pretend to be a capable device whatever machine runs the test.
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
      Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
      const w = window as unknown as { __raf: number };
      w.__raf = 0;
      const original = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (callback) => {
        w.__raf++;
        return original(callback);
      };
    });
    await page.goto('/');
    await expect(page.locator('.hero__poster')).toBeVisible();
    const webgl2 = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2')));
    test.skip(!webgl2, 'this machine has no WebGL2, so the poster is the expected result');
    await expect(page.locator('[data-field]')).toHaveAttribute('data-live', 'true', { timeout: 15_000 });
    const size = await page.locator('[data-field]').evaluate((canvas: HTMLCanvasElement) => ({
      ratio: canvas.width / canvas.clientWidth,
    }));
    expect(size.ratio).toBeLessThanOrEqual(0.91);

    await page.locator('.footer').scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);
    const before = await page.evaluate(() => (window as unknown as { __raf: number }).__raf);
    await page.waitForTimeout(1000);
    const after = await page.evaluate(() => (window as unknown as { __raf: number }).__raf);
    expect(after - before).toBe(0);

    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(600);
    const resumed = await page.evaluate(() => (window as unknown as { __raf: number }).__raf);
    expect(resumed).toBeGreaterThan(after);
  });

  for (const [name, patch] of [
    ['four CPU cores', "Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 })"],
    ['4 GB of memory', "Object.defineProperty(navigator, 'deviceMemory', { get: () => 4 })"],
    ['Save-Data', "Object.defineProperty(navigator, 'connection', { get: () => ({ saveData: true }) })"],
    ['no WebGL2', 'delete window.WebGL2RenderingContext'],
  ] as const) {
    test(`poster only with ${name}`, async ({ page }) => {
      const requests: string[] = [];
      page.on('request', (request) => requests.push(request.url()));
      await page.addInitScript(patch);
      await page.goto('/');
      await page.waitForLoadState('load');
      await page.waitForTimeout(2500);
      await expect(page.locator('[data-field]')).not.toHaveAttribute('data-live', 'true');
      expect(requests.filter((url) => url.includes('activation-field'))).toEqual([]);
    });
  }
});
