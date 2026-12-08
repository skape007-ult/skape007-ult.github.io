import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export type Site = CollectionEntry<'site'>['data'];
export type Project = CollectionEntry<'research'>;
export type ChipStatus = 'done' | 'in-progress' | 'planned' | 'abstract-submitted';

export const STATUS_LABEL: Record<ChipStatus, string> = {
  done: 'Done',
  'in-progress': 'In progress',
  planned: 'Planned',
  'abstract-submitted': 'Abstract submitted',
};

export async function getSite(): Promise<Site> {
  const entry = await getEntry('site', 'site');
  if (!entry) throw new Error('src/content/site.yaml is missing or invalid');
  return entry.data;
}

/**
 * Whether a report's PDF is in the repository when the site is built.
 * A report that names no `file` is taken to be there. A missing file hides the link.
 */
export function reportAvailable(report: { file?: string | undefined }): boolean {
  return !report.file || existsSync(join(process.cwd(), report.file));
}

/** Research projects in display order. */
export async function getProjects(): Promise<Project[]> {
  const all = await getCollection('research', ({ data }) => data.section === 'research');
  return all.sort((a, b) => a.data.order - b.data.order);
}

/** Case studies that belong to the Builds section, served at /builds/<id>/. */
export async function getBuildStudies(): Promise<Project[]> {
  const all = await getCollection('research', ({ data }) => data.section === 'builds');
  return all.sort((a, b) => a.data.order - b.data.order);
}

/** Site path of a case study. */
export function studyPath(project: Project): string {
  return `/${project.data.section}/${project.id}/`;
}

/** Published posts, newest first. */
export async function getPosts(): Promise<CollectionEntry<'writing'>[]> {
  const all = await getCollection('writing', ({ data }) => !data.draft);
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

/** News, newest first. */
export async function getNews(): Promise<CollectionEntry<'news'>[]> {
  const all = await getCollection('news');
  return all.sort((a, b) => b.data.date.localeCompare(a.data.date));
}

export const MAX_STORIES = 2;

/** Short stories: the featured one first, then by `order`. At most two are shown. */
export async function getStories(): Promise<CollectionEntry<'fiction'>[]> {
  const all = (await getCollection('fiction', ({ data }) => !data.draft)).sort(
    (a, b) => Number(b.data.featured) - Number(a.data.featured) || a.data.order - b.data.order,
  );
  if (all.length > MAX_STORIES) {
    console.warn(`[fiction] ${all.length} stories found; only the first ${MAX_STORIES} are shown.`);
  }
  return all.slice(0, MAX_STORIES);
}

export function wordCount(text: string | undefined): number {
  return (text ?? '').trim().split(/\s+/).filter(Boolean).length;
}

/** "2026-12" → "Dec 2026"; "2026-12-08" → "8 Dec 2026". */
export function monthLabel(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const label = new Date(Date.UTC(year!, (month ?? 1) - 1, day ?? 1)).toLocaleDateString('en-GB', {
    month: 'short',
    year: 'numeric',
    ...(day ? { day: 'numeric' } : {}),
    timeZone: 'UTC',
  });
  return label;
}

/**
 * Position of a readout on its scale, as fractions between 0 and 1.
 * Understands "0.895", "86%", "4 / 32" and ranges such as "4,216–9,868".
 */
export function barFor(value: string, scaleMax?: number): { from: number; to: number } | null {
  const nums = (value.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => Number(n.replace(/,/g, '')));
  const first = nums[0];
  const second = nums[1];
  if (first === undefined) return null;
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  if (value.includes('/') && second !== undefined) {
    return { from: 0, to: clamp(first / (scaleMax ?? second)) };
  }
  if (!scaleMax) return null;
  if (/[–-]/.test(value) && second !== undefined) {
    return { from: clamp(first / scaleMax), to: clamp(second / scaleMax) };
  }
  return { from: 0, to: clamp(first / scaleMax) };
}

/** Date of the last commit (falls back to the build date outside a git checkout). */
export function lastUpdated(): Date {
  try {
    const day = execSync('git log -1 --format=%cs', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(day)) return new Date(`${day}T00:00:00Z`);
  } catch {
    /* not a git checkout */
  }
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function longDate(date: Date): string {
  return date.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}
