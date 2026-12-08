// Temporary: narrows down why Firefox's page crashes when axe scans a page with a live demo.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const live = async (page: Page) => {
  await page.goto('/research/grokking/');
  await page.locator('[data-demo-kind="grokking"]').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-demo-kind="grokking"]')).toHaveAttribute('data-demo-state', 'live');
};

test.describe('probe', () => {
  test.skip(({ browserName }) => browserName !== 'firefox');

  test('A as is', async ({ page }) => {
    await live(page);
    await new AxeBuilder({ page }).analyze();
  });
  test('C scrolled back to top', async ({ page }) => {
    await live(page);
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(300);
    await new AxeBuilder({ page }).analyze();
  });
  test('D no colour contrast rule', async ({ page }) => {
    await live(page);
    await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze();
  });
  test('E demo stage excluded', async ({ page }) => {
    await live(page);
    await new AxeBuilder({ page }).exclude('[data-demo-stage]').analyze();
  });
  test('F only the demo stage', async ({ page }) => {
    await live(page);
    await new AxeBuilder({ page }).include('[data-demo-stage]').analyze();
  });
  test('G legacy mode', async ({ page }) => {
    await live(page);
    await new AxeBuilder({ page }).setLegacyMode(true).analyze();
  });
  test('H static, scrolled to the demo', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/research/grokking/');
    await page.locator('[data-demo-kind="grokking"]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await new AxeBuilder({ page }).analyze();
  });
});

test.describe('probe without tracing', () => {
  test.skip(({ browserName }) => browserName !== 'firefox');
  test.use({ trace: 'off' });
  test('B tracing off', async ({ page }) => {
    await live(page);
    await new AxeBuilder({ page }).analyze();
  });
});
