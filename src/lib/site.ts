import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { execSync } from 'node:child_process';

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

/** Research projects in display order. */
export async function getProjects(): Promise<Project[]> {
  const all = await getCollection('research');
  return all.sort((a, b) => a.data.order - b.data.order);
}

/** Published posts, newest first. */
export async function getPosts(): Promise<CollectionEntry<'writing'>[]> {
  const all = await getCollection('writing', ({ data }) => !data.draft);
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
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
