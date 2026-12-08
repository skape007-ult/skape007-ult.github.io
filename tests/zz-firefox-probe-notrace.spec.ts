// Temporary: the same scan with tracing off.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.use({ trace: 'off' });
test.skip(({ browserName }) => browserName !== 'firefox');

test('B tracing off', async ({ page }) => {
  await page.goto('/research/grokking/');
  await page.locator('[data-demo-kind="grokking"]').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-demo-kind="grokking"]')).toHaveAttribute('data-demo-state', 'live');
  await new AxeBuilder({ page }).analyze();
});
