import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { PAGES } from './pages';

const summarise = (violations: Awaited<ReturnType<AxeBuilder['analyze']>>['violations']) =>
  violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);

// Contrast is only meaningful once fades have finished: wait for every finite animation, for two seconds at most.
const settle = async (page: Page) => {
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const finite = document.getAnimations().filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime));
    return Promise.race([Promise.all(finite.map((animation) => animation.finished.catch(() => {}))), new Promise((resolve) => setTimeout(resolve, 2000))]).then(() => {});
  });
};

test.describe('accessibility', () => {
  for (const path of PAGES) {
    test(`axe finds no violations on ${path}`, async ({ page }) => {
      await page.goto(path);
      const results = await new AxeBuilder({ page }).analyze();
      expect(summarise(results.violations)).toEqual([]);
    });
  }

  test('axe finds no violations at phone width', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByText('Menu', { exact: true }).click();
    const results = await new AxeBuilder({ page }).analyze();
    expect(summarise(results.violations)).toEqual([]);
  });

  test('axe finds no violations with the palette and shortcut help open', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Open command palette' }).click();
    await expect(page.getByRole('combobox')).toBeFocused();
    await settle(page);
    let results = await new AxeBuilder({ page }).analyze();
    expect(summarise(results.violations)).toEqual([]);

    await page.keyboard.press('Escape');
    await expect(page.locator('#palette')).not.toHaveAttribute('open', '');
    await page.keyboard.press('?');
    await expect(page.getByRole('heading', { name: 'Keyboard shortcuts' })).toBeVisible();
    await settle(page);
    results = await new AxeBuilder({ page }).analyze();
    expect(summarise(results.violations)).toEqual([]);
  });

  test('body text and muted text meet contrast on every surface', async ({ page }) => {
    await page.goto('/');
    const ratios = await page.evaluate(() => {
      const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const rgb = (name: string) => {
        probe.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        probe.fillRect(0, 0, 1, 1);
        return Array.from(probe.getImageData(0, 0, 1, 1).data.slice(0, 3));
      };
      const luminance = (c: number[]) => {
        const [r, g, b] = c.map((v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        }) as [number, number, number];
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const contrast = (a: string, b: string) => {
        const [hi, lo] = [luminance(rgb(a)), luminance(rgb(b))].sort((x, y) => y - x) as [number, number];
        return (hi + 0.05) / (lo + 0.05);
      };
      return {
        textOnBg: contrast('--text', '--bg'),
        mutedOnBg: contrast('--muted', '--bg'),
        mutedOnSurface: contrast('--muted', '--surface'),
        mutedOnSurface2: contrast('--muted', '--surface-2'),
        warnOnSurface: contrast('--warn', '--surface'),
        accentInk: contrast('--accent-ink', '--accent'),
      };
    });
    expect(ratios.textOnBg).toBeGreaterThanOrEqual(7);
    for (const [name, ratio] of Object.entries(ratios)) expect(ratio, name).toBeGreaterThanOrEqual(4.5);
  });
});
