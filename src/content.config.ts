import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { parse as parseYaml } from 'yaml';

/** Project status. `abstract-submitted` is only used for notes, never as a project status. */
const status = z.enum(['done', 'in-progress', 'planned']);
const chipStatus = z.enum(['done', 'in-progress', 'planned', 'abstract-submitted']);

const readout = z.object({
  /** Shown exactly as written, e.g. "0.895", "4 / 32", "86%", "4,216–9,868". */
  value: z.string(),
  label: z.string(),
  /** Optional: draws a 2px bar of the value against this maximum. */
  scaleMax: z.number().positive().optional(),
});

const timelineItem = z.object({
  title: z.string(),
  role: z.string(),
  dates: z.string(),
  /** Only used to order the timeline (newest first). Never displayed. */
  sort: z.number(),
  details: z.array(z.string()).default([]),
});

const site = defineCollection({
  loader: file('src/content/site.yaml', {
    parser: (text) => [{ id: 'site', ...(parseYaml(text) as Record<string, unknown>) }],
  }),
  schema: z.object({
    name: z.string(),
    monogram: z.string(),
    location: z.string(),
    eyebrow: z.string(),
    tagline: z.string(),
    status_line: z.string(),
    seeking: z.string(),
    description: z.string(),
    bio: z.object({ short: z.string(), long: z.string() }),
    links: z.object({
      email: z.email(),
      github: z.url(),
      linkedin: z.url(),
      cv: z.string(),
      grokking_visualiser: z.url(),
    }),
    visuals_default: z.enum(['on', 'off']).default('on'),
    now_updated: z.coerce.date(),
    now: z.array(z.object({ label: z.string(), text: z.string(), status: status.optional() })),
    education: z.array(timelineItem),
    experience: z.array(timelineItem),
    community: z.array(z.object({ name: z.string(), text: z.string() })).default([]),
    skills: z.object({ tools: z.string(), methods: z.string() }),
    fiction: z.string(),
    builds: z.array(
      z.object({
        title: z.string(),
        text: z.string(),
        url: z.url().optional(),
        /** Id of a case study in src/content/research/ with `section: builds`; links the row to it. */
        study: z.string().optional(),
        readout: readout.optional(),
      }),
    ),
    writing: z.object({
      reports: z.array(
        z.object({
          title: z.string(),
          kind: z.string(),
          meta: z.string(),
          text: z.string(),
          url: z.string(),
          /** Path of the file in the repository; a missing file is listed in TODO.md. */
          file: z.string().optional(),
        }),
      ),
      fiction: z.string(),
    }),
    writing_note: z.string(),
    talks: z.array(z.object({ title: z.string(), text: z.string(), url: z.url().optional() })),
    honours: z.array(z.object({ title: z.string(), detail: z.string().optional() })),
    beyond: z.array(z.object({ title: z.string(), text: z.string(), url: z.url().optional() })),
    todos: z.array(z.string()).default([]),
  }),
});

const research = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/research' }),
  schema: ({ image }) => z.object({
    title: z.string(),
    /** Title used on the home-page card. Defaults to `title`. */
    cardTitle: z.string().optional(),
    /** Short machine name shown in metadata, e.g. the repository name. */
    name: z.string(),
    /** Position in the research grid and in j/k navigation. */
    order: z.number(),
    /** Only used to order the timeline (newest first). Never displayed. */
    sort: z.number(),
    status,
    dates: z.string(),
    /** Grid footprint on desktop: large = 8 columns x 2 rows, small = 4 columns, half = 6 columns. */
    size: z.enum(['large', 'small', 'half']).default('small'),
    summary: z.string(),
    readouts: z.array(readout).default([]),
    /** Readouts for the home-page tile. Defaults to `readouts`. Lead with the finding. */
    cardReadouts: z.array(readout).optional(),
    /** One existing figure from the project's repository, shown on the tile and the case study. */
    figure: z
      .object({
        src: image(),
        alt: z.string(),
        /** Path of the figure in the repository, shown as the caption. */
        path: z.string(),
        /** Link to the figure in the repository. */
        url: z.url(),
      })
      .optional(),
    links: z
      .object({
        repo: z.url().optional(),
        branch: z.url().optional(),
        demo: z.url().optional(),
      })
      .default({}),
    /** Shows "Code available on request" instead of repository links. */
    codeOnRequest: z.boolean().default(false),
    notes: z.array(z.object({ status: chipStatus, text: z.string() })).default([]),
    followUp: z
      .object({
        status,
        title: z.string(),
        text: z.string(),
        link: z.object({ label: z.string(), url: z.url() }).optional(),
      })
      .optional(),
    /** Where the case study lives: Research (/research/<id>/) or Builds (/builds/<id>/). */
    section: z.enum(['research', 'builds']).default('research'),
    /** Inline interactive demos shown on the case study, in this order. */
    demos: z.array(z.enum(['grokking', 'superposition', 'probe', 'typist', 'nanogpt'])).default([]),
    /** Click-to-load interactive demo (never loads on its own). */
    demo: z
      .object({
        url: z.url(),
        title: z.string(),
        /** Optional screenshot in public/, shown until the visitor loads the demo. */
        poster: z.string().optional(),
      })
      .optional(),
    todos: z.array(z.string()).default([]),
  }),
});

const news = defineCollection({
  loader: file('src/content/news.yaml', {
    parser: (text) =>
      (parseYaml(text) as Record<string, unknown>[]).map((item, index) => ({ id: `news-${index}`, ...item })),
  }),
  schema: z.object({
    /** "YYYY-MM" or "YYYY-MM-DD". */
    date: z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/),
    text: z.string(),
    url: z.string().optional(),
  }),
});

/** Short stories. At most two are shown; the featured one comes first. */
const fiction = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/fiction' }),
  schema: z.object({
    title: z.string(),
    featured: z.boolean().default(false),
    order: z.number().default(99),
    draft: z.boolean().default(false),
  }),
});

const writing = defineCollection({
  loader: glob({ pattern: '*.{md,mdx}', base: './src/content/writing' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    draft: z.boolean().default(false),
    /** Set to true on posts that use maths so the KaTeX stylesheet is loaded. */
    math: z.boolean().default(false),
  }),
});

export const collections = { site, research, writing, news, fiction };
