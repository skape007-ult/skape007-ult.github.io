// Temporary: narrows down why Firefox's page crashes when axe scans a page with a live demo.
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const axeSource = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
const live = async (page: Page, path = '/research/grokking/', kind = 'grokking') => {
  await page.goto(path);
  await page.locator(`[data-demo-kind="${kind}"]`).scrollIntoViewIfNeeded();
  await expect(page.locator(`[data-demo-kind="${kind}"]`)).toHaveAttribute('data-demo-state', 'live');
};
const stage = '[data-demo-kind] [data-demo-stage]';

test.describe('probe', () => {
  test.skip(({ browserName }) => browserName !== 'firefox');

  test('P1 trivial evaluates', async ({ page }) => {
    await live(page);
    for (let i = 0; i < 10; i++) expect(await page.evaluate((n) => n + 1, i)).toBe(i + 1);
  });
  test('P2 inject axe only', async ({ page }) => {
    await live(page);
    await page.evaluate(axeSource);
    expect(await page.evaluate(() => typeof (window as any).axe)).toBe('object');
  });
  test('P3 one cheap rule, direct', async ({ page }) => {
    await live(page);
    await page.evaluate(axeSource);
    await page.evaluate(() => (window as any).axe.run(document, { runOnly: { type: 'rule', values: ['document-title'] } }).then(() => 1));
  });
  test('P10 full run, direct', async ({ page }) => {
    await live(page);
    await page.evaluate(axeSource);
    await page.evaluate(() => (window as any).axe.run().then(() => 1));
  });
  test('P4 inputs removed', async ({ page }) => {
    await live(page);
    await page.evaluate((s) => document.querySelectorAll(`${s} input`).forEach((node) => node.remove()), stage);
    await new AxeBuilder({ page }).analyze();
  });
  test('P5 svg removed', async ({ page }) => {
    await live(page);
    await page.evaluate((s) => document.querySelectorAll(`${s} svg`).forEach((node) => node.remove()), stage);
    await new AxeBuilder({ page }).analyze();
  });
  test('P6 module scripts removed from head', async ({ page }) => {
    await live(page);
    await page.evaluate(() => document.head.querySelectorAll('script[src*="Demo"]').forEach((node) => node.remove()));
    await new AxeBuilder({ page }).analyze();
  });
  test('P7 three seconds later', async ({ page }) => {
    await live(page);
    await page.waitForTimeout(3000);
    await new AxeBuilder({ page }).analyze();
  });
  test('P8 live under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/research/grokking/');
    await page.locator('[data-demo-load]').click();
    await expect(page.locator('[data-demo-kind="grokking"]')).toHaveAttribute('data-demo-state', 'live');
    await new AxeBuilder({ page }).analyze();
  });
  test('P9 stage emptied', async ({ page }) => {
    await live(page);
    await page.evaluate((s) => document.querySelector(s)!.replaceChildren(), stage);
    await new AxeBuilder({ page }).analyze();
  });
  test('P11 explorer, stage emptied', async ({ page }) => {
    await live(page, '/research/causal-probe/', 'explorer');
    await page.evaluate((s) => document.querySelector(s)!.replaceChildren(), stage);
    await new AxeBuilder({ page }).analyze();
  });
  test('P12 template removed', async ({ page }) => {
    await live(page);
    await page.evaluate(() => document.querySelectorAll('template[data-demo-module]').forEach((node) => node.remove()));
    await new AxeBuilder({ page }).analyze();
  });
  test('P13 fallback removed', async ({ page }) => {
    await live(page);
    await page.evaluate(() => document.querySelectorAll('[data-demo-fallback]').forEach((node) => node.remove()));
    await new AxeBuilder({ page }).analyze();
  });
});
