# skape007-ult.github.io

Personal research website of Sahil Paliwal. Live at <https://skape007-ult.github.io/>.

Static site built with [Astro](https://astro.build/) 7 and [Tailwind CSS](https://tailwindcss.com/) 4. No client framework, no analytics, no cookies, no third-party embeds. Fonts (Geist Sans, Geist Mono, Geist Pixel; SIL OFL 1.1) are self-hosted.

## Run locally

Requires Node 22.23.4 or newer (Node 24 or 26 LTS recommended).

```bash
npm install
npm run dev        # http://localhost:4321
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with live reload |
| `npm run build` | Regenerates `TODO.md`, then builds the site into `dist/` |
| `npm run preview` | Serves `dist/` locally |
| `npm run check` | Type-check, build, and run the Chromium test suite |
| `npm test` | Playwright tests in Chromium, WebKit and Firefox (build first; run `npx playwright install` once) |
| `npm run sizes` | Prints the JS / CSS / font size table and checks the budgets |
| `npm run lighthouse` | Lighthouse (mobile), median of three runs per page against the local build |
| `npm run lighthouse -- https://skape007-ult.github.io` | One Lighthouse run per page against the live site |
| `npm run screenshots -- 4` | Review screenshots into `tests/screenshots/round-4/` |
| `npm run assets` | Regenerates favicons and the grain tile |
| `npm run poster` | Re-captures the static hero fallback from the live shader (build first, rebuild after) |

## Edit text

Everything that is not a research project lives in one file: [`src/content/site.yaml`](src/content/site.yaml). Name, tagline, short and long bio, links, the Now card (`now` and `now_updated`), education, experience, community, skills, Builds, Talks, Honours, Beyond research, the Writing entries and the Writing note are all there. Edit, save, and the site rebuilds.

The file is validated at build time against the schema in [`src/content.config.ts`](src/content.config.ts), so a typo in a field name fails the build with a readable message instead of shipping a broken page.

### Home sections

| Section | Where to edit |
| --- | --- |
| Hero line under the tagline | `seeking` in `site.yaml` |
| Builds | `builds` in `site.yaml`: one `title` and one `text` line each; add `url:` to link a repository |
| Writing | `writing.reports` in `site.yaml` (reports with a PDF in `public/`), plus posts and fiction below |
| Talks | `talks` in `site.yaml` |
| Honours | `honours` in `site.yaml`: `title` and an optional `detail` |
| Beyond research | `beyond` in `site.yaml` |
| News | [`src/content/news.yaml`](src/content/news.yaml): `date` (`YYYY-MM` or `YYYY-MM-DD`), `text`, optional `url`; sorted newest first |

A report listed under `writing.reports` names its PDF in `file:` (for example `public/IPQ_report.pdf`). The build checks for that file: while it is missing, the entry is shown without a link, the build warns, and the file is listed in `TODO.md`. File names are case-sensitive on GitHub Pages, so `IPQ_Report.pdf` would not serve `/IPQ_report.pdf`.

### TODOs

Anything still missing is listed under `todos:` in `site.yaml` or in a project's frontmatter. These never appear on the site. Every build collects them into [`TODO.md`](TODO.md).

## Add or edit a research project

Each project is one Markdown file in [`src/content/research/`](src/content/research/). The file name becomes the URL: `grokking.md` is served at `/research/grokking/`. The frontmatter drives the home-page tile, the case-study header and the Open Graph image; the body is the case study.

```markdown
---
title: "Grokking on modular addition"
cardTitle: "Grokking on modular addition"   # optional, title used on the home-page tile
name: grokking                               # short machine name shown in metadata
order: 2                                     # position in the grid and in j/k navigation
sort: 2026.10                                # timeline order only (newest first), never shown
status: done                                 # done | in-progress | planned
dates: "Oct – Nov 2026"
size: small                                  # large (8 cols x 2 rows) | small (4 cols) | half (6 cols)
summary: "One or two sentences. Shown on the case study and used as the meta description."
readouts:
  - value: "4,216–9,868"                     # shown exactly as written
    label: "steps to first reach 95% test accuracy across three seeds"
    scaleMax: 25000                          # optional: draws the 2px scale bar
links:
  repo: https://github.com/skape007-ult/grokking-visualiser
  demo: https://skape007-ult.github.io/grokking-visualiser/
# codeOnRequest: true                        # shows "Code available on request" instead of links
# notes:                                     # extra chips under the header
#   - status: abstract-submitted
#     text: "Conference name"
# followUp:                                  # a clearly labelled follow-up block
#   status: in-progress
#   title: "Follow-up: ..."
#   text: "..."
# demo:                                      # click-to-load iframe, never loads on its own
#   url: https://example.com/demo/
#   title: "Demo title"
#   poster: /demos/demo.avif                 # optional screenshot in public/
todos:
  - "Anything still missing; collected into TODO.md"
---

## Question

...

## Approach

...

## Results

- ...

## Limitations & negative results

- ...
```

Use these four `##` headings; leave one out if there is nothing to say yet (and add a line under `todos`). The Links section is generated from the frontmatter.

Statuses are always shown as text plus colour. Unfinished work must use `in-progress` or `planned`; a `planned` project is labelled "Planned" on its tile, its case study, the timeline, the command palette and its social image.

## Add a post

Posts are Markdown or MDX files in [`src/content/writing/`](src/content/writing/). The folder ships empty and the site shows the `writing_note` from `site.yaml` until the first post exists. `first-post.md` is served at `/writing/first-post/`.

```markdown
---
title: "Post title"
description: "One sentence, used as the meta description."
date: 2027-01-15
math: true          # loads the KaTeX stylesheet on this page (also detected from $...$ in the text)
# draft: true       # keeps the post out of the build
---

Inline maths such as $a + b \equiv c \pmod{97}$ and display maths:

$$
\mathrm{logit}(c) = \sum_{k} A_k \cos\!\left(\frac{2\pi k (a + b - c)}{97}\right)
$$
```

Maths is rendered at build time (remark-math and KaTeX), so no JavaScript is shipped for it.

## Add a short story

The Fiction page (`/writing/fiction/`) shows one line (`writing.fiction` in `site.yaml`) and up to two stories. A story is a Markdown file in [`src/content/fiction/`](src/content/fiction/); a slot stays hidden until its file exists, and with no files the page shows only the line.

```markdown
---
title: "Story title"
featured: true      # the featured story is listed first and larger
order: 1            # then by order
# draft: true       # keeps the story out of the build
---

Story text, one blank line between paragraphs.
```

Only the first two stories (featured first) are built; the build warns if there are more.

## Research figures

A research card and its case study can show one figure. Put an existing plot from the project's repository in [`src/assets/figures/`](src/assets/figures/) and reference it in the project's frontmatter:

```yaml
figure:
  src: ../../assets/figures/project-plot.png
  alt: "What the plot shows, in a sentence."
  path: figures/plot.png                                   # path inside the repository
  url: https://github.com/skape007-ult/project/blob/main/figures/plot.png
```

`cardReadouts` (same shape as `readouts`) sets what the home card shows when it should differ from the full list on the case study.

## Interactive demos

Five case studies carry a demo: [`/builds/serial-typist/`](src/content/research/serial-typist.md), `/builds/nanogpt/`, `/research/grokking/`, `/research/causal-probe/` and `/research/superposition/`. A case study opts in through its frontmatter:

```yaml
demos: [grokking]        # any of: typist, nanogpt, grokking, probe, superposition
section: builds          # optional: serve the page at /builds/<file-name>/ instead of /research/
```

A Builds entry in `src/content/site.yaml` links to its case study with `study: <file-name>`.

How a demo loads:

- Each demo is a component in [`src/components/demos/`](src/components/demos/) wrapped in `DemoFrame.astro`, with its code in [`src/scripts/demos/`](src/scripts/demos/). The page first shows a static fallback (a figure or the first item, plus tables with every number). This is all that visitors without JavaScript see.
- The demo's script sits in an inert `<template>` and is fetched only when the frame scrolls to within 200 px of the screen (`loader.ts`). It stops its timers and playback when it scrolls away again.
- Visitors who prefer reduced motion keep the static fallback and get a "Load …" button; nothing plays on its own for them. A demo with no motion of its own, or with its own still presentation, sets `mountWhenReduced` on its frame and loads as usual (the typed-text replay shows the final text and a scrubber; the nanoGPT sample browser shows each reply whole).
- Larger data is not bundled: the grokking embedding snapshots and the nanoGPT vocabularies and samples are JSON files in `public/demos/`, fetched when their demo opens. The nanoGPT model (13.9 MB with its copy filter) is fetched only when the visitor presses "Load the model", and runs in a web worker.
- Charts with fixed data (the two causal-probe charts) are rendered at build time and need no script.
- The home page loads none of this: its JavaScript is the same with or without the demos.

Data: every number in a demo comes from a result file in that project's repository. [`src/data/SOURCES.md`](src/data/SOURCES.md) lists the source file, commit and check for each dataset, and the three commands that regenerate `src/data/*.json` and `public/demos/*`.

Video: the Serial Typist page plays `public/typist-demo.mp4` (muted, looping) with `public/typist-demo-poster.jpg` as its poster. The video element has no source until it nears the screen, so nothing is fetched early; visitors without JavaScript get a plain video with controls. If the file is missing the page shows "Video to be added." instead.

JavaScript per page, gzipped (`npm run sizes` prints this table and fails if a budget is exceeded):

| Page | On load | Demo, loaded on scroll |
| --- | --- | --- |
| Home | 4.6 kB (plus the 14.2 kB hero shader, lazy) | none |
| `/builds/serial-typist/` | 5.7 kB | 10.4 kB |
| `/builds/nanogpt/` | 5.7 kB | 4.5 kB (plus a 3.0 kB worker when the model is loaded) |
| `/research/grokking/` | 5.7 kB | 7.5 kB |
| `/research/causal-probe/` | 5.7 kB | 3.5 kB |
| `/research/superposition/` | 5.7 kB | 4.6 kB |
| Every other page | 4.6 kB | none |

Budgets: 35 kB on load for the home page, 10 kB on load for any other page, 12 kB of demo code per page, 70 kB in total on any page.

## Replace the CV

Put the PDF at `public/Sahil_Paliwal_CV.pdf` (exact name). Every CV link on the site points to `/Sahil_Paliwal_CV.pdf`. If the file is missing the build prints a warning and adds an entry to `TODO.md`; the links stay in place.

## Visuals

The hero shows a small WebGL "activation field". It is optional by design:

- It is loaded lazily after the page has finished loading, renders at reduced resolution, is capped at 30 fps, and stops when the hero is off screen or the tab is hidden.
- A static poster is shown instead when the visitor prefers reduced motion, has Save-Data on, has no WebGL2, has 4 or fewer CPU cores or 4 GB or less of memory, or has switched visuals off.
- Visitors can switch it with "Visuals: on/off" in the footer or "Toggle visuals" in the command palette. The choice is stored in `localStorage` (`visuals`), nowhere else.

To turn visuals off by default, set this in `src/content/site.yaml`:

```yaml
visuals_default: "off"
```

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `⌘K` / `Ctrl K`, or `/` | Command palette |
| `j` / `k` | Next / previous project |
| `g` then `r`, `a`, `c`, `h` | Research, About, CV, home |
| `?` | Shortcut help |
| `~` | Terminal |

## Project layout

```text
src/
  content/site.yaml          all site-wide text
  content/research/*.md      one file per research project
  content/writing/           posts (empty for now)
  content/fiction/           short stories (at most two are shown)
  content/news.yaml          dated one-liners for the News section
  assets/figures/            one existing plot per research project
  data/                      datasets for the demos, with SOURCES.md
  content.config.ts          content schemas
  components/, layouts/      Astro components (components/demos/ holds the interactive demos)
  pages/                     routes, including build-time Open Graph images (og/[slug].png.ts)
  scripts/                   vanilla TypeScript: palette, keys, readouts, spotlight, shader, terminal
  styles/tokens.css          design tokens (colour, type, motion)
  styles/global.css          all component styles
public/                      favicons, hero poster, grain tile, robots.txt, CV
scripts/                     asset, poster and TODO generators; demo-data/ extracts the demo datasets
tests/                       Playwright specs, Lighthouse, size report, screenshots
```

## How deploy works

Pushing to `main` runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml): it builds the site with the official Astro action and publishes `dist/` to GitHub Pages (Settings → Pages → Source: GitHub Actions). The workflow can also be started by hand from the Actions tab. Pull requests run [`.github/workflows/ci.yml`](.github/workflows/ci.yml), which type-checks, builds, checks the size budgets, runs the tests in Chromium, WebKit and Firefox, and runs Lighthouse.

The "Last updated" date in the footer is the date of the latest commit.

## Licence

Fonts in `src/assets/fonts/` are licensed under the SIL Open Font License 1.1 (see `src/assets/fonts/OFL.txt`).
