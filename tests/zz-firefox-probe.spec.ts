// Temporary: narrows down why Firefox's page crashes when axe scans a page with a live demo.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, test, type Page } from '@playwright/test';

const require = createRequire(import.meta.url);
const RULES: string[] = require('axe-core').getRules().map((rule: { ruleId: string }) => rule.ruleId);
const axeSource = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
const live = async (page: Page) => {
  await page.goto('/research/grokking/');
  await page.locator('[data-demo-kind="grokking"]').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-demo-kind="grokking"]')).toHaveAttribute('data-demo-state', 'live');
};
const run = (page: Page, options: object = {}) => page.evaluate((o) => (window as any).axe.run(document, o).then(() => 1), options);

test.describe('probe', () => {
  test.skip(({ browserName }) => browserName !== 'firefox');
  test.describe.configure({ retries: 0 });

  test('Q1 static, normal motion, scrolled to the demo', async ({ page }) => {
    await page.route(/Demo[^/]*\.js$/, (route) => route.abort());
    await page.goto('/research/grokking/');
    await page.locator('[data-demo-kind="grokking"]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await page.evaluate(axeSource);
    await run(page);
  });
  test('Q2 static, normal motion, not scrolled', async ({ page }) => {
    await page.goto('/research/grokking/');
    await page.waitForTimeout(800);
    await page.evaluate(axeSource);
    await run(page);
  });
  test('Q3 live, instant scrolling forced', async ({ page }) => {
    await live(page);
    await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' });
    await page.evaluate(axeSource);
    await run(page);
  });
  test('Q4 live, animations and transitions off', async ({ page }) => {
    await live(page);
    await page.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; }' });
    await page.evaluate(axeSource);
    await run(page);
  });
  test('Q5 another page with no demo, scrolled', async ({ page }) => {
    await page.goto('/research/natural-deduction/');
    await page.locator('.pager, footer').first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await page.evaluate(axeSource);
    await run(page);
  });
  test('Q6 home, scrolled', async ({ page }) => {
    await page.goto('/');
    await page.locator('#about').scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await page.evaluate(axeSource);
    await run(page);
  });

  for (const rule of RULES) {
    test(`rule ${rule}`, async ({ page }) => {
      await live(page);
      await page.evaluate(axeSource);
      await run(page, { runOnly: { type: 'rule', values: [rule] } });
    });
  }
});
