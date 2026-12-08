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
    community: z.array(z.object({ name: z.string(), text: z.string() })),
    skills: z.object({ tools: z.string(), methods: z.string() }),
    fiction: z.string(),
    other_work: z.array(
      z.object({
        title: z.string(),
        text: z.string(),
        url: z.url().optional(),
        readout: readout.optional(),
      }),
    ),
    writing_note: z.string(),
    todos: z.array(z.string()).default([]),
  }),
});

const research = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/research' }),
  schema: z.object({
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

export const collections = { site, research, writing };
