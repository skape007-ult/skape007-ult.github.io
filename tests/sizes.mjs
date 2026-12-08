// Prints the JS / CSS / font size table from dist/ and checks the budgets.
// Usage: npm run build && npm run sizes
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} kB`;
const gz = (buffer) => gzipSync(buffer, { level: 9 }).length;

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(entries.map((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)])));
  return files.flat();
}

const files = await walk(dist);
const rel = (file) => file.slice(dist.length - 1);
const sizes = new Map();
for (const file of files) {
  if (/\.(js|css|woff2)$/.test(file)) {
    const buffer = await readFile(file);
    sizes.set(rel(file), { raw: buffer.length, gzip: gz(buffer), text: /\.(js|css)$/.test(file) ? buffer.toString() : '' });
  }
}

const js = [...sizes.keys()].filter((file) => file.endsWith('.js'));
/** Static imports of a chunk, followed recursively. */
function closure(entry, seen = new Set()) {
  if (seen.has(entry) || !sizes.has(entry)) return seen;
  seen.add(entry);
  const dir = entry.slice(0, entry.lastIndexOf('/') + 1);
  for (const match of sizes.get(entry).text.matchAll(/(?:from|import)\s*["']\.\/([\w.-]+\.js)["']/g)) closure(dir + match[1], seen);
  return seen;
}

const heroEntry = js.find((file) => /activation-field/.test(file));
const hero = heroEntry ? closure(heroEntry) : new Set();
const sum = (list, key) => list.reduce((total, file) => total + sizes.get(file)[key], 0);

const pages = files.filter((file) => file.endsWith('.html')).map(rel).sort();
const rows = [];
let worstJs = 0;
let worstCss = 0;
let fontFiles = new Set();
for (const page of pages) {
  const html = await readFile(join(dist, page), 'utf8');
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+\.js)"/g)].map((match) => match[1]);
  const inlineJs = [...html.matchAll(/<script(?![^>]*(?:src=|application\/(?:ld\+)?json))[^>]*>([\s\S]*?)<\/script>/g)].map((match) => match[1]).join('');
  const initial = new Set();
  for (const script of scripts) closure(script, initial);
  const initialJs = sum([...initial], 'gzip') + (inlineJs ? gz(Buffer.from(inlineJs)) : 0);
  const lazy = js.filter((file) => !initial.has(file));
  const links = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+\.css)"/g)].map((match) => match[1]);
  const inlineCss = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1]).join('');
  const css = sum(links, 'gzip') + (inlineCss ? gz(Buffer.from(inlineCss)) : 0);
  const fonts = [...new Set([...(inlineCss + links.map((link) => sizes.get(link)?.text ?? '').join('')).matchAll(/url\("?([^")]+\.woff2)"?\)/g)].map((match) => match[1]))];
  fonts.forEach((font) => fontFiles.add(font));
  const total = initialJs + sum(lazy, 'gzip');
  worstJs = Math.max(worstJs, total);
  worstCss = Math.max(worstCss, css);
  rows.push({ page, initialJs, total, css, fonts: fonts.length, fontBytes: sum(fonts.filter((font) => sizes.has(font)), 'raw') });
}

const home = rows.find((row) => row.page === '/index.html');
const heroGzip = sum([...hero], 'gzip');
const fontBytes = sum([...fontFiles].filter((font) => sizes.has(font)), 'raw');

console.log('\n| Page | Initial JS (gz) | All JS incl. lazy (gz) | CSS (gz) | Fonts |');
console.log('| --- | --- | --- | --- | --- |');
for (const row of rows) console.log(`| ${row.page} | ${kb(row.initialJs)} | ${kb(row.total)} | ${kb(row.css)} | ${row.fonts} files, ${kb(row.fontBytes)} |`);

console.log('\n| File | Raw | Gzip | Loaded |');
console.log('| --- | --- | --- | --- |');
for (const [file, size] of [...sizes].sort()) {
  const loaded = file.endsWith('.woff2') ? 'font' : hero.has(file) ? 'lazy (hero)' : file.endsWith('.css') ? 'stylesheet' : 'script';
  console.log(`| ${file} | ${kb(size.raw)} | ${file.endsWith('.woff2') ? 'n/a' : kb(size.gzip)} | ${loaded} |`);
}

const budgets = [
  ['Initial JS on / (excluding the lazy hero chunk)', home.initialJs, 35 * 1024],
  ['Hero chunk', heroGzip, 25 * 1024],
  ['Total JS on any page', worstJs, 70 * 1024],
  ['CSS on any page', worstCss, 30 * 1024],
  ['Fonts on first load', fontBytes, 120 * 1024],
];
console.log('\n| Budget | Actual | Limit | |');
console.log('| --- | --- | --- | --- |');
let failed = fontFiles.size > 3;
for (const [name, actual, limit] of budgets) {
  const ok = actual <= limit;
  if (!ok) failed = true;
  console.log(`| ${name} | ${kb(actual)} | ${kb(limit)} | ${ok ? 'ok' : 'OVER'} |`);
}
console.log(`| Font files | ${fontFiles.size} | 3 | ${fontFiles.size <= 3 ? 'ok' : 'OVER'} |`);
process.exit(failed ? 1 : 0);
