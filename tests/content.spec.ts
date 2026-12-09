import { expect, test } from '@playwright/test';
import { BUILD_STUDIES, CASE_STUDIES, PAGES, SECTIONS, VIEWPORTS } from './pages';

const READOUTS: Record<string, [value: string, label: string][]> = {
  '/': [
    ['0.895', 'AUROC from the hypothesis text alone, without the premise'],
    ['8 / 8', 'model × benchmark cells where probes are below the text-only baseline'],
    ['0.765', 'Qwen2.5-3B probe on the debiased pool: it only matches a lookup of the premise statements'],
    ['4,216–9,868', 'steps to first reach 95% test accuracy across three seeds'],
    ['0.86', 'of phase-diagram cells matching numerical theory (n=2, m=1)'],
    ['86.9%', 'greedy accuracy on 8,622 held-out theorems'],
    ['84.8%', 'per-event finger assignment (97% hand-level)'],
  ],
  '/research/causal-probe/': [
    ['0.895', 'AUROC from the hypothesis text alone, without the premise'],
    ['8 / 8', 'model × benchmark cells where probes are below the text-only baseline'],
    ['0.765', 'Qwen2.5-3B probe on the debiased pool: it only matches a lookup of the premise statements'],
  ],
  '/research/grokking/': [['4,216–9,868', 'steps to first reach 95% test accuracy across three seeds']],
  '/research/superposition/': [['0.86', 'of phase-diagram cells matching numerical theory (n=2, m=1)']],
  '/research/natural-deduction/': [['86.9%', 'greedy accuracy on 8,622 held-out theorems']],
  '/builds/nanogpt/': [
    ['12.7% → 3.2%', 'share of training tokens that are unknown, before and after the tokenizer rebuild'],
    ['12.7M', 'parameters in the final model: 6 layers, 6 heads, 384 dimensions'],
    ['4.22', 'best validation loss, at step 1,500 (perplexity 68)'],
  ],
};

test.describe('content', () => {
  test('home shows who, what and where', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sahil Paliwal');
    await expect(page.locator('.hero__tagline')).toHaveText(
      'First-year Computer Science student at the University of Toronto working on mechanistic interpretability and AI safety: how language models reason internally, and how to tell real reasoning from shortcuts.',
    );
    await expect(page.locator('.hero__status')).toHaveText('Now: pre-registered LoRA fine-tuning follow-up (in progress)');
    await expect(page.getByRole('link', { name: /View research/ })).toBeVisible();
    await expect(page.locator('#writing')).toContainText('First post coming in January 2027.');
    for (const id of SECTIONS) {
      await expect(page.locator(`section#${id}`)).toBeVisible();
    }
  });

  for (const [path, readouts] of Object.entries(READOUTS)) {
    test(`readouts are server-rendered exactly on ${path}`, async ({ request }) => {
      const html = await (await request.get(path)).text();
      const decoded = html.replace(/&#39;/g, "'").replace(/&amp;/g, '&');
      for (const [value, label] of readouts) {
        expect(decoded, `${value} on ${path}`).toContain(`>${value}<`);
        expect(decoded, `label for ${value}`).toContain(label);
      }
    });
  }

  test('unfinished work is labelled as unfinished', async ({ page }) => {
    await page.goto('/');
    const tiles = page.locator('[data-card]');
    await expect(tiles).toHaveCount(5);
    await expect(tiles.nth(0).locator('.chip')).toHaveText('In progress');
    await expect(tiles.nth(4).locator('.chip')).toHaveText('Planned');
    await expect(tiles.nth(4)).toContainText('Planned: from probes to interventions');

    await page.goto('/research/causal-interventions/');
    await expect(page.locator('.cs__meta .chip').first()).toHaveText('Planned');
    await expect(page.locator('[data-readout]')).toHaveCount(0);

    await page.goto('/research/causal-probe/');
    await expect(page.locator('.cs__note')).toContainText('Abstract submitted');
    await expect(page.locator('.cs__note')).toContainText('ASSU Undergraduate Research Conference (University of Toronto)');
    await expect(page.locator('.followup .chip')).toHaveText('In progress');
  });

  test('natural deduction has no repository link', async ({ page }) => {
    await page.goto('/research/natural-deduction/');
    await expect(page.getByText('Code available on request').first()).toBeVisible();
    await expect(page.locator('main a[href*="github.com"]')).toHaveCount(0);
  });

  test('writing lists the IPQ report and fiction, with no posts yet', async ({ page, request }) => {
    await page.goto('/writing/');
    await expect(page.locator('main')).toContainText('First post coming in January 2027.');
    await expect(page.locator('.postlist')).toHaveCount(0);
    const report = page.getByRole('link', {
      name: 'To what extent do different large language model architectures affect energy consumption and environmental externalities connected to them?',
    });
    await expect(report).toHaveAttribute('href', '/IPQ_report.pdf');
    const pdf = await request.get('/IPQ_report.pdf');
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()['content-type']).toContain('application/pdf');
    const cv = await request.get('/Sahil_Paliwal_CV.pdf');
    expect(cv.status()).toBe(200);
    expect(cv.headers()['content-type']).toContain('application/pdf');
    await expect(page.locator('main')).toContainText('Cambridge International Project Qualification · 2026 · about 5,000 words');
    await expect(page.locator('main').getByRole('link', { name: 'Fiction', exact: true })).toHaveAttribute('href', '/writing/fiction/');
    for (const path of ['/', '/writing/']) {
      const text = (await (await request.get(path)).text()).toLowerCase();
      expect(text, path).not.toContain('peer-reviewed');
      expect(text, path).not.toMatch(/\bpublished\b/);
    }
  });

  test('fiction page lists Hope first and stories are verbatim', async ({ page }) => {
    await page.goto('/writing/fiction/');
    await expect(page.locator('main')).toContainText(
      'Life: a 28-page, 12,000-word anthology of short stories exploring time, entropy and identity, written over four years.',
    );
    const cards = page.locator('.story-card');
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toContainText('Hope');
    await expect(cards.nth(1)).toContainText('Just do it');

    await page.goto('/writing/fiction/hope/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hope');
    const hope = page.locator('.story__body');
    await expect(hope).toContainText('As he hung to a fragile piece of string, balancing himself through sheer willpower, he stared at the void of emptiness and despair.');
    await expect(hope).toContainText('It is truly remarkable how a figment of imagination can help a person reach happiness, after being inches away from depression.');

    await page.goto('/writing/fiction/just-do-it/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Just do it');
    const just = page.locator('.story__body');
    await expect(just).toContainText('I feel it. I feel the shuddered breaths.');
    await expect(just).toContainText('With that, I close my eyes and let the freezing water of the cold shower hit my face.');
  });

  test('builds, talks, honours, beyond research and news', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.hero__seeking')).toHaveText('Looking for summer 2027 research positions in interpretability and evaluation.');
    const builds = page.locator('#builds');
    // Only projects with a public repository are listed, each linking to its own page.
    await expect(builds.locator('li')).toHaveCount(2);
    await expect(builds.getByRole('link', { name: 'Serial Typist' })).toHaveAttribute('href', '/builds/serial-typist/');
    await expect(builds.getByRole('link', { name: 'nanoGPT experiments' })).toHaveAttribute('href', '/builds/nanogpt/');
    for (const name of ['Chess960', 'J.A.R.V.I.S.', 'Jarvis', 'Manim']) await expect(page.locator('main')).not.toContainText(name);
    await expect(builds.locator('a[href*="github.com"]')).toHaveCount(0);

    const talk = page.locator('#talks').getByRole('link', { name: /Watch on YouTube/ });
    await expect(talk).toHaveAttribute('href', 'https://www.youtube.com/watch?v=-AxMY0E9rDk');
    await expect(page.locator('#talks')).toContainText('Why should we fear Artificial Intelligence?');
    await expect(page.locator('#talks')).toContainText('TED-Ed talk to an audience of 600+');

    const honours = page.locator('#honours li');
    await expect(honours).toHaveCount(8);
    await expect(honours.nth(0)).toContainText('Top in the World');
    await expect(page.locator('#honours')).toContainText('Mathematics A*, Computer Science A*, Further Mathematics A');
    await expect(page.locator('#honours')).toContainText('Top 10 of 200 teams judged by Microsoft');
    await expect(page.locator('#honours')).toContainText('Valfee Research Fellow, top-10 global finalist');
    await expect(page.locator('#honours')).toContainText('Research on revitalising endangered languages; presented to MIT judges');
    await expect(page.locator('#honours')).toContainText('School topper');

    const beyond = page.locator('#beyond li');
    await expect(beyond).toHaveCount(4);
    await expect(page.locator('#beyond')).toContainText('Head Boy (Grade 9), JBCN International School');
    await expect(page.locator('#beyond')).toContainText('Initiated the interschool InspirUs event and launched a school-wide peer-teaching programme.');
    await expect(page.locator('#beyond')).not.toContainText('2,000');
    await expect(page.locator('#beyond')).toContainText('13 conferences: 6 Best Delegate, 7 High Commendation');
    await expect(page.locator('#beyond')).toContainText('Invited to the Global Round (Yale).');
    await expect(page.locator('#beyond')).toContainText('20+ students, class averages from ~50% to ~80%');

    const news = page.locator('#news li');
    await expect(news).toHaveCount(1);
    await expect(news.first()).toContainText('Dec 2026');
    await expect(news.first()).toContainText('Abstract on causal-probe submitted to the ASSU Undergraduate Research Conference.');
  });

  test('research cards lead with findings, figures and the grokking demo', async ({ page }) => {
    await page.goto('/');
    const tiles = page.locator('[data-card]');
    await expect(tiles.nth(0)).not.toContainText('retracted');
    await expect(tiles.nth(0)).not.toContainText('multiple-comparison');
    await expect(page.locator('.tile__figure img')).toHaveCount(3);
    for (const alt of await page.locator('.tile__figure img').evaluateAll((imgs) => imgs.map((img) => img.getAttribute('alt')))) {
      expect(alt?.length).toBeGreaterThan(20);
    }
    await expect(page.locator('.tile__demo')).toHaveAttribute('href', 'https://skape007-ult.github.io/grokking-visualiser/');
    await expect(page.locator('.timeline')).not.toContainText('Planned');
  });

  test('removed items appear on no page', async ({ request }) => {
    for (const path of PAGES) {
      const html = await (await request.get(path)).text();
      // The first two names are bracketed so that searching the repository for them finds nothing, this file included.
      expect(html, path).not.toMatch(/t[a]isi|toronto[ ]ai[ ]safety|chess960|j\.a\.r\.v\.i\.s|jarvis|manim/i);
    }
  });

  test('nav labels match section titles', async ({ page }) => {
    await page.goto('/');
    for (const link of await page.locator('.nav__links a[data-nav-section]').all()) {
      const id = await link.getAttribute('data-nav-section');
      await expect(page.locator(`#${id}-title`)).toHaveText((await link.textContent())!.trim());
    }
  });

  test('404 page', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist/');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('404');
    await expect(page.getByText('This direction had no effect on the output.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Home', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Research', exact: true }).last()).toBeVisible();
  });
});

test.describe('meta', () => {
  test('every page has unique title, description and social tags', async ({ request }) => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const path of PAGES) {
      const html = await (await request.get(path)).text();
      const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
      const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
      expect(title, `title on ${path}`).toBeTruthy();
      expect(description, `description on ${path}`).toBeTruthy();
      titles.add(title!);
      descriptions.add(description!);
      expect(html).toContain('property="og:title"');
      expect(html).toContain('name="twitter:card" content="summary_large_image"');
      expect(html).toContain('name="theme-color" content="#0A0B0D"');
      if (path !== '/404.html') {
        expect(html).toContain(`<link rel="canonical" href="https://skape007-ult.github.io${path}"`);
      }
      const image = html.match(/property="og:image" content="https:\/\/skape007-ult\.github\.io([^"]+)"/)?.[1];
      expect(image, `og:image on ${path}`).toBeTruthy();
      const png = await request.get(image!);
      expect(png.status()).toBe(200);
      expect(png.headers()['content-type']).toContain('image/png');
    }
    expect(titles.size).toBe(PAGES.length);
    expect(descriptions.size).toBe(PAGES.length);
  });

  test('home carries Person structured data built from given facts', async ({ request }) => {
    const html = await (await request.get('/')).text();
    const json = html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)?.[1];
    expect(json).toBeTruthy();
    expect(JSON.parse(json!)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: 'Sahil Paliwal',
      url: 'https://skape007-ult.github.io/',
      sameAs: ['https://github.com/skape007-ult', 'https://www.linkedin.com/in/sahil-paliwal-978676201'],
      affiliation: { '@type': 'CollegeOrUniversity', name: 'University of Toronto' },
    });
  });

  test('sitemap, robots and icons exist', async ({ request }) => {
    for (const path of ['/sitemap-index.xml', '/sitemap-0.xml', '/robots.txt', '/favicon.svg', '/favicon.ico', '/apple-touch-icon.png', '/hero-poster.avif', '/noise.png']) {
      expect((await request.get(path)).status(), path).toBe(200);
    }
    const sitemap = await (await request.get('/sitemap-0.xml')).text();
    for (const slug of CASE_STUDIES) expect(sitemap).toContain(`/research/${slug}/`);
    for (const slug of BUILD_STUDIES) expect(sitemap).toContain(`/builds/${slug}/`);
    expect(sitemap).not.toContain('404');
  });

  test('view-transition names are unique on each page', async ({ request }) => {
    for (const path of PAGES) {
      const html = await (await request.get(path)).text();
      const names = Array.from(html.matchAll(/view-transition-name:\s*([\w-]+)/g), (match) => match[1]);
      expect(new Set(names).size, `duplicate view-transition-name on ${path}`).toBe(names.length);
    }
    const home = await (await request.get('/')).text();
    const study = await (await request.get('/research/grokking/')).text();
    for (const name of ['rs-title-grokking', 'rs-chip-grokking']) {
      expect(home).toContain(`view-transition-name:${name}`);
      expect(study).toContain(`view-transition-name:${name}`);
    }
  });
});

test.describe('responsive', () => {
  for (const viewport of VIEWPORTS) {
    test(`no horizontal scroll at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      for (const path of PAGES) {
        await page.goto(path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${path} overflows by ${overflow}px`).toBeLessThanOrEqual(0);
      }
    });
  }
});
