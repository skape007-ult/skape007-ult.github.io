import type { APIRoute, GetStaticPaths } from 'astro';
import { readFile } from 'node:fs/promises';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { getBuildStudies, getProjects, getSite, getStories } from '../../lib/site';

const BG = '#0A0B0D';
const LINE = '#232731';
const SURFACE = '#171A21';
const TEXT = '#E6E8EB';
const MUTED = '#8B93A1';
const ACCENT = '#C8F560';

interface Card {
  title: string;
  label: string;
}

export const getStaticPaths: GetStaticPaths = async () => {
  const site = await getSite();
  const projects = await getProjects();
  const stories = await getStories();
  const builds = await getBuildStudies();
  return [
    ...builds.map((b) => ({ params: { slug: b.id }, props: { title: b.data.title, label: `Builds · ${b.data.dates}` } })),
    { params: { slug: 'fiction' }, props: { title: 'Fiction', label: 'Writing · Fiction' } },
    ...stories.map((s) => ({ params: { slug: `fiction-${s.id}` }, props: { title: s.data.title, label: 'Fiction · Short story' } })),
    { params: { slug: 'home' }, props: { title: 'Mechanistic interpretability and AI safety', label: site.eyebrow } },
    ...projects.map((p) => ({
      params: { slug: p.id },
      props: {
        title: p.data.status === 'planned' ? `Planned: ${p.data.title}` : p.data.title,
        label: p.data.status === 'planned' ? 'Research · Planned' : `Research · ${p.data.dates}`,
      },
    })),
  ];
};

const font = (file: string) => readFile(new URL(`../../assets/og/${file}`, import.meta.url)).catch(() => readFile(`src/assets/og/${file}`));

type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({ type, props: { style, children } });

/** A deterministic strip of grid cells with a probe line, echoing the hero. */
function cells(): Node[] {
  const out: Node[] = [];
  const cols = 34;
  const rows = 5;
  const probe = 23;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const n = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      const near = Math.abs(x - probe) <= 1 && n > 0.35;
      out.push(
        h('div', {
          width: 26,
          height: 26,
          margin: 3,
          borderRadius: 6,
          background: near ? ACCENT : n > 0.6 ? LINE : SURFACE,
          opacity: near ? (x === probe ? 1 : 0.55) : 1,
        }),
      );
    }
  }
  return out;
}

export const GET: APIRoute = async ({ props }) => {
  const { title, label } = props as Card;
  const site = await getSite();
  const [regular, semibold, mono] = await Promise.all([font('Geist-400.woff'), font('Geist-600.woff'), font('GeistMono-400.woff')]);

  const svg = await satori(
    h(
      'div',
      { width: 1200, height: 630, display: 'flex', flexDirection: 'column', background: BG, color: TEXT, fontFamily: 'Geist', position: 'relative' },
      [
        h('div', { display: 'flex', flexDirection: 'column', padding: '64px 72px 0', flexGrow: 1 }, [
          h('div', { display: 'flex', fontFamily: 'Geist Mono', fontSize: 22, color: MUTED, letterSpacing: 0.5 }, label),
          h('div', { display: 'flex', marginTop: 28, fontSize: 34, fontWeight: 600, letterSpacing: -1 }, site.name),
          h(
            'div',
            { display: 'flex', marginTop: 14, maxWidth: 1000, fontSize: title.length > 48 ? 58 : 72, fontWeight: 600, lineHeight: 1.06, letterSpacing: -2.4 },
            title,
          ),
        ]),
        h('div', { display: 'flex', flexWrap: 'wrap', width: 1088, margin: '0 56px 44px' }, cells()),
        // The probe line stays below the title so it never crosses the text.
        h('div', { position: 'absolute', left: 56 + 23 * 32 + 15, top: 392, width: 2, height: 238, background: ACCENT, opacity: 0.9 }),
      ],
    ) as unknown as Parameters<typeof satori>[0],
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: 'Geist', data: regular, weight: 400, style: 'normal' },
        { name: 'Geist', data: semibold, weight: 600, style: 'normal' },
        { name: 'Geist Mono', data: mono, weight: 400, style: 'normal' },
      ],
    },
  );

  const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
