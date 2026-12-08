// Lighthouse gate (mobile preset).
//   npm run build && npm run lighthouse            three runs per page against the local build, median reported
//   npm run lighthouse -- https://example.com      one run per page against a deployed site
import { mkdir, writeFile } from 'node:fs/promises';
import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';
import { serve } from './server.mjs';

const remote = process.argv[2];
const runs = remote ? 1 : 3;
const paths = ['/', '/research/causal-probe/', '/research/grokking/', '/research/superposition/', '/research/natural-deduction/', '/research/causal-interventions/', '/builds/serial-typist/', '/builds/nanogpt/', '/writing/fiction/', '/writing/fiction/hope/', '/404.html'];
const GATES = { performance: 95, accessibility: 100, 'best-practices': 100, seo: 100 };
const LIMITS = { lcp: 1800, cls: 0.01, tbt: 100 };

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const server = remote ? null : await serve(4325);
const base = (remote ?? server.url).replace(/\/$/, '');
const outDir = new URL('./.lighthouse/', import.meta.url);
await mkdir(outDir, { recursive: true });

const rows = [];
let failed = false;

try {
  for (const path of paths) {
    const samples = [];
    for (let i = 0; i < runs; i++) {
      const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless=new', '--no-first-run'] });
      try {
        const result = await lighthouse(base + path, { port: chrome.port, output: 'json', logLevel: 'error' });
        const { categories, audits } = result.lhr;
        samples.push({
          performance: Math.round(categories.performance.score * 100),
          accessibility: Math.round(categories.accessibility.score * 100),
          'best-practices': Math.round(categories['best-practices'].score * 100),
          seo: Math.round(categories.seo.score * 100),
          lcp: audits['largest-contentful-paint'].numericValue,
          cls: audits['cumulative-layout-shift'].numericValue,
          tbt: audits['total-blocking-time'].numericValue,
          failing: Object.values(audits)
            .filter((audit) => audit.score !== null && audit.score < 1 && audit.scoreDisplayMode === 'binary')
            .map((audit) => audit.id),
        });
        await writeFile(new URL(`${remote ? 'live' : 'local'}${path.replace(/\W+/g, '-')}${i}.json`, outDir), result.report);
      } finally {
        await chrome.kill();
      }
    }
    const row = { page: path };
    for (const key of ['performance', 'accessibility', 'best-practices', 'seo', 'lcp', 'cls', 'tbt']) {
      row[key] = median(samples.map((sample) => sample[key]));
    }
    row.failing = [...new Set(samples.flatMap((sample) => sample.failing))];
    rows.push(row);
    for (const [key, min] of Object.entries(GATES)) if (row[key] < min) failed = true;
    if (row.lcp > LIMITS.lcp || row.cls > LIMITS.cls || row.tbt > LIMITS.tbt) failed = true;
  }
} finally {
  await server?.stop();
}

console.log(`\nLighthouse, mobile preset, ${remote ? `1 run against ${base}` : `median of ${runs} runs against the local build`}\n`);
console.log('| Page | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT |');
console.log('| --- | --- | --- | --- | --- | --- | --- | --- |');
for (const row of rows) {
  console.log(
    `| ${row.page} | ${row.performance} | ${row.accessibility} | ${row['best-practices']} | ${row.seo} | ${(row.lcp / 1000).toFixed(2)} s | ${row.cls.toFixed(3)} | ${Math.round(row.tbt)} ms |`,
  );
}
for (const row of rows) if (row.failing.length) console.log(`\n${row.page} failing audits: ${row.failing.join(', ')}`);
console.log(failed ? '\nGate FAILED' : '\nGate passed');
process.exit(failed ? 1 : 0);
