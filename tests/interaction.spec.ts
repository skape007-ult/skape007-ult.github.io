import { expect, test } from '@playwright/test';

const mod = process.platform === 'darwin' ? 'Meta' : 'Control';

test.describe('command palette', () => {
  test('opens from the keyboard and navigates to a case study', async ({ page }) => {
    await page.goto('/');
    await page.locator('.nav__mono').focus();
    await page.keyboard.press(`${mod}+k`);
    const input = page.getByRole('combobox');
    await expect(input).toBeFocused();
    await expect(page.locator('#palette-status')).toHaveText(/\d+ results/);

    await page.keyboard.type('grokking mod');
    await expect(page.locator('#palette-status')).toHaveText('1 result');
    const active = await input.getAttribute('aria-activedescendant');
    await expect(page.locator(`#${active}`)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator(`#${active}`)).toContainText('Grokking on modular addition');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/research\/grokking\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Grokking on modular addition');
  });

  test('fuzzy matching, arrow keys and escape', async ({ page }) => {
    await page.goto('/');
    await page.locator('.nav__mono').focus();
    await page.keyboard.press('/');
    const input = page.getByRole('combobox');
    await expect(input).toBeFocused();
    await input.fill('spr');
    await expect(page.getByRole('option').first()).toContainText('Superposition');
    await input.fill('');
    const first = await input.getAttribute('aria-activedescendant');
    await page.keyboard.press('ArrowDown');
    expect(await input.getAttribute('aria-activedescendant')).not.toBe(first);
    await page.keyboard.press('ArrowUp');
    expect(await input.getAttribute('aria-activedescendant')).toBe(first);
    await input.fill('zzzzqqq');
    await expect(page.locator('#palette-empty')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#palette')).not.toHaveAttribute('open', '');
    await expect(page.locator('.nav__mono')).toBeFocused();
  });

  test('opens from the nav keycap and runs actions', async ({ page }) => {
    await page.goto('/research/causal-probe/');
    await page.getByRole('button', { name: 'Open command palette' }).click();
    await page.getByRole('combobox').fill('shortcuts');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Keyboard shortcuts' })).toBeVisible();
  });
});

test.describe('keyboard navigation', () => {
  test('j and k move through project cards', async ({ page }) => {
    await page.goto('/');
    await page.locator('body').press('j');
    await expect(page.locator('[data-card] .tile__title a').nth(0)).toBeFocused();
    await page.keyboard.press('j');
    await expect(page.locator('[data-card] .tile__title a').nth(1)).toBeFocused();
    await page.keyboard.press('k');
    await expect(page.locator('[data-card] .tile__title a').nth(0)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/research\/causal-probe\/$/);
  });

  test('j and k move between case studies', async ({ page }) => {
    await page.goto('/research/causal-probe/');
    await page.locator('body').press('j');
    await expect(page).toHaveURL(/\/research\/grokking\/$/);
    await page.locator('body').press('k');
    await expect(page).toHaveURL(/\/research\/causal-probe\/$/);
  });

  test('g sequences and ? help', async ({ page }) => {
    await page.goto('/research/grokking/');
    await page.locator('body').press('g');
    await page.keyboard.press('a');
    await expect(page).toHaveURL(/\/#about$/);
    await page.locator('body').press('g');
    await page.keyboard.press('r');
    await expect(page).toHaveURL(/\/#research$/);
    await expect(page.locator('#research')).toBeInViewport();
    await page.keyboard.press('?');
    await expect(page.locator('#shortcuts')).toHaveAttribute('open', '');
    await page.keyboard.press('Escape');
    await expect(page.locator('#shortcuts')).not.toHaveAttribute('open', '');
  });

  test('terminal easter egg opens on ~ and answers commands', async ({ page }) => {
    await page.goto('/');
    await page.locator('body').press('~');
    const input = page.getByRole('textbox', { name: 'Terminal command' });
    await expect(input).toBeFocused();
    await input.fill('ls research');
    await page.keyboard.press('Enter');
    await expect(page.locator('.term__log')).toContainText('causal-interventions');
    await expect(page.locator('.term__log')).toContainText('Planned');
    await input.fill('cat about');
    await page.keyboard.press('Enter');
    await expect(page.locator('.term__log')).toContainText('First-year CS student at the University of Toronto');
    await page.keyboard.press('Escape');
    await expect(page.locator('.term')).not.toHaveAttribute('open', '');
  });

  test('shortcuts are ignored while typing', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Open command palette' }).click();
    await page.keyboard.type('j?g');
    await expect(page.getByRole('combobox')).toHaveValue('j?g');
    await expect(page.locator('#shortcuts')).not.toHaveAttribute('open', '');
  });

  test('focus is visible', async ({ page, browserName }) => {
    // Safari only tabs to links with Option held (unless the user changes a system setting).
    const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
    await page.goto('/');
    await page.keyboard.press(tab);
    await expect(page.locator('.skip')).toBeFocused();
    await page.keyboard.press(tab);
    const outline = await page.evaluate(() => {
      const style = getComputedStyle(document.activeElement!);
      return { width: style.outlineWidth, style: style.outlineStyle };
    });
    expect(outline).toEqual({ width: '2px', style: 'solid' });
  });
});

test.describe('small interactions', () => {
  test('copy email shows a toast', async ({ page, context, browserName }) => {
    if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/');
    await page.getByRole('button', { name: 'Copy email' }).click();
    await expect(page.locator('#toast')).toHaveText(/^Email (copied|selected)/);
    if (browserName === 'chromium') {
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('sahil.paliwal@mail.utoronto.ca');
    }
    await expect(page.locator('#toast')).toHaveAttribute('data-show', 'false', { timeout: 4000 });
  });

  test('CV links download the PDF', async ({ page }) => {
    await page.goto('/');
    const cv = page.locator('.hero__actions a', { hasText: 'CV' });
    await expect(cv).toHaveAttribute('href', '/Sahil_Paliwal_CV.pdf');
    await expect(cv).toHaveAttribute('download', '');
  });

  test('bio toggle swaps short and long', async ({ page }) => {
    await page.goto('/#about');
    const short = page.locator('p[data-bio="short"]');
    const long = page.locator('p[data-bio="long"]');
    await expect(short).toBeVisible();
    await expect(long).toBeHidden();
    await page.getByText('Long', { exact: true }).click();
    await expect(long).toBeVisible();
    await expect(long).toContainText('from Mumbai and based in Toronto');
    await expect(short).toBeHidden();
  });

  test('mobile menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.locator('.nav__links')).toBeHidden();
    await page.getByText('Menu', { exact: true }).click();
    await page.locator('.nav__menu-panel a', { hasText: 'About' }).click();
    await expect(page).toHaveURL(/#about$/);
    await expect(page.locator('.nav__menu-panel')).toBeHidden();
  });

  test('grokking demo never loads on its own', async ({ page }) => {
    await page.route('**/grokking-visualiser/**', (route) => route.fulfill({ contentType: 'text/html', body: '<title>demo</title><p>demo</p>' }));
    await page.goto('/research/grokking/');
    await expect(page.locator('iframe')).toHaveCount(0);
    await expect(page.locator('.demo a')).toHaveAttribute('href', 'https://skape007-ult.github.io/grokking-visualiser/');
    await page.getByRole('button', { name: 'Load interactive demo' }).click();
    const frame = page.locator('.demo iframe');
    await expect(frame).toHaveAttribute('src', 'https://skape007-ult.github.io/grokking-visualiser/');
    await expect(frame).toHaveAttribute('title', 'Grokking visualiser');
    await expect(frame).toHaveAttribute('loading', 'lazy');
  });

  test('visuals toggle is remembered', async ({ page }) => {
    await page.goto('/');
    const toggle = page.locator('[data-visuals-toggle]');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(toggle).toContainText('off');
    await page.reload();
    await expect(page.locator('[data-visuals-toggle]')).toHaveAttribute('aria-pressed', 'false');
    await page.waitForTimeout(1500);
    await expect(page.locator('[data-field]')).not.toHaveAttribute('data-live', 'true');
  });
});
