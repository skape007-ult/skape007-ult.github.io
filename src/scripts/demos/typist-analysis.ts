// Typing analysis, ported from analyze.py in the serial_typist repository.
// Same definitions and thresholds; tests/typist-analysis.spec.ts checks this port against the
// repository's own analysis.json for a recorded session.

export type Hand = 'Left' | 'Right';
export type Finger = 'pinky' | 'ring' | 'middle' | 'index';
/** [hand, finger, counts towards finger workload] */
export type Assignment = [Hand, Finger, (0 | 1)?] | null;
/** [time in ms, 1 = press / 0 = release, key] */
export type KeyEvent = [number, number, string];

const SLOW_BIGRAM_PERCENTILE = 0.75;
const MIN_BIGRAM_OCCURRENCES = 2;
const CHARS_PER_WORD = 5;
const PAUSE_IKI_MULTIPLIER = 5;

export const isLetter = (key: string) => key.length === 1 && key.toLowerCase() !== key.toUpperCase();

/** Standard touch-typing fingering (CANONICAL_FINGERINGS in analyze.py). */
export const CANONICAL: Record<string, [Hand, Finger]> = {};
const assign = (keys: string, hand: Hand, finger: Finger) => {
  for (const key of keys) CANONICAL[key] = [hand, finger];
};
assign('1qaz', 'Left', 'pinky');
assign('2wsx', 'Left', 'ring');
assign('3edc', 'Left', 'middle');
assign('45rtfgvb', 'Left', 'index');
assign('67yhnujm', 'Right', 'index');
assign('8ik,', 'Right', 'middle');
assign('9ol.', 'Right', 'ring');
assign("0p;/'[]\\-=", 'Right', 'pinky');
CANONICAL.backspace = ['Right', 'pinky'];
CANONICAL.enter = ['Right', 'pinky'];
CANONICAL.tab = ['Left', 'pinky'];

export const canonicalFinger = (key: string): Assignment => {
  const hit = CANONICAL[key.length === 1 ? key.toLowerCase() : key];
  return hit ? [hit[0], hit[1], 1] : null;
};

const median = (values: number[]) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);

/** First quartile, as Python's statistics.quantiles(data, n=4)[0] (exclusive method). */
function firstQuartile(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const n = 4;
  const m = sorted.length + 1;
  let j = Math.floor(m / n);
  j = Math.min(Math.max(j, 1), sorted.length - 1);
  const delta = m - j * n;
  return (sorted[j - 1] * (n - delta) + sorted[j] * delta) / n;
}

export interface BigramStat {
  bigram: string;
  count: number;
  medianMs: number;
  minMs: number;
  maxMs: number;
  slow: boolean;
  category: Category | null;
}
export type Category = 'sameFinger' | 'sameHand' | 'crossHand';
export interface KeyStat {
  key: string;
  presses: number;
  /** Median interval from the previous key press to this key, pauses excluded. */
  medianMs: number;
  holdMs: number;
}
export interface Analysis {
  presses: number;
  letters: number;
  typingSeconds: number;
  ikiMedianMs: number;
  ikiP25Ms: number;
  holdMedianMs: number;
  pauseThresholdMs: number;
  pauseCount: number;
  pauseSeconds: number;
  wpm: { burst: number; active: number; raw: number; peak: number };
  bigrams: BigramStat[];
  uniqueBigrams: number;
  bigramOccurrences: number;
  slowThresholdMs: number;
  categories: Record<Category | 'unknown', { count: number; medianMs: number }>;
  /** Share of letter-to-letter transitions that switch hands. */
  alternation: number | null;
  keys: KeyStat[];
  fingers: { label: string; count: number; share: number }[];
  errors: { errorBigram: string; count: number; intended: string | null }[];
  backspaces: number;
}

export interface Options {
  /**
   * Drop letter-to-letter intervals above the pause threshold from the bigram table, as analyze.py does now.
   * The stored analysis.json of the recorded session was written before that filter existed, so replaying
   * that session turns it off to show the numbers in its report.
   */
  dropPauses?: boolean;
}

export function analyse(events: KeyEvent[], fingerOf: (pressIndex: number, key: string) => Assignment, { dropPauses = true }: Options = {}): Analysis {
  const presses = events.filter((e) => e[1] === 1).map((e, i) => ({ t: e[0], key: e[2], index: i }));
  const releases = events.filter((e) => e[1] === 0);

  // Layer 1: timing fundamentals
  const ikis: number[] = [];
  for (let i = 1; i < presses.length; i++) ikis.push(presses[i].t - presses[i - 1].t);
  const ikiMedian = median(ikis);

  const releaseQueue = new Map<string, number[]>();
  for (const [t, , key] of releases) {
    if (!releaseQueue.has(key)) releaseQueue.set(key, []);
    releaseQueue.get(key)!.push(t);
  }
  const holds: number[] = [];
  const holdsByKey = new Map<string, number[]>();
  for (const press of presses) {
    const queue = releaseQueue.get(press.key) ?? [];
    const at = queue.findIndex((t) => t > press.t);
    if (at === -1) continue;
    const hold = queue.splice(at, 1)[0] - press.t;
    holds.push(hold);
    const key = press.key.length === 1 ? press.key.toLowerCase() : press.key;
    if (!holdsByKey.has(key)) holdsByKey.set(key, []);
    holdsByKey.get(key)!.push(hold);
  }

  const typingSeconds = presses.length ? (presses[presses.length - 1].t - presses[0].t) / 1000 : 0;
  const letters = presses.filter((p) => isLetter(p.key));
  const words = letters.length / CHARS_PER_WORD;
  const pauseThreshold = ikiMedian > 0 ? PAUSE_IKI_MULTIPLIER * ikiMedian : Infinity;
  const pauses = ikis.filter((iki) => iki > pauseThreshold);
  const pauseSeconds = pauses.reduce((a, b) => a + b, 0) / 1000;
  const activeSeconds = Math.max(typingSeconds - pauseSeconds, 0);
  const ikiP25 = ikis.length >= 4 ? firstQuartile(ikis) : ikiMedian;
  const raw = presses.length ? words / Math.max(typingSeconds / 60, 1e-6) : 0;
  const wpm = {
    raw,
    active: activeSeconds > 0 ? words / Math.max(activeSeconds / 60, 1e-6) : raw,
    burst: ikiMedian > 0 ? 60000 / (ikiMedian * CHARS_PER_WORD) : 0,
    peak: ikiP25 > 0 ? 60000 / (ikiP25 * CHARS_PER_WORD) : 0,
  };

  // Layer 2: bigrams are consecutive letter presses; intervals above the pause threshold are dropped.
  const groups = new Map<string, number[]>();
  let occurrences = 0;
  for (let i = 1; i < letters.length; i++) {
    const dt = letters[i].t - letters[i - 1].t;
    if (dropPauses && dt > pauseThreshold) continue;
    const bigram = letters[i - 1].key.toLowerCase() + letters[i].key.toLowerCase();
    if (!groups.has(bigram)) groups.set(bigram, []);
    groups.get(bigram)!.push(dt);
    occurrences++;
  }

  // Finger relationship of each letter-to-letter transition (not pause-filtered, as in analyze.py).
  const categoryTimes: Record<Category | 'unknown', number[]> = { sameFinger: [], sameHand: [], crossHand: [], unknown: [] };
  const categoryOf = new Map<string, Category>();
  for (let i = 1; i < letters.length; i++) {
    const a = fingerOf(letters[i - 1].index, letters[i - 1].key);
    const b = fingerOf(letters[i].index, letters[i].key);
    const dt = letters[i].t - letters[i - 1].t;
    if (!a || !b) {
      categoryTimes.unknown.push(dt);
      continue;
    }
    const category: Category = a[0] !== b[0] ? 'crossHand' : a[1] === b[1] ? 'sameFinger' : 'sameHand';
    categoryTimes[category].push(dt);
    categoryOf.set(letters[i - 1].key.toLowerCase() + letters[i].key.toLowerCase(), category);
  }
  const categories = Object.fromEntries(
    Object.entries(categoryTimes).map(([name, times]) => [name, { count: times.length, medianMs: median(times) }]),
  ) as Analysis['categories'];
  const known = categories.sameFinger.count + categories.sameHand.count + categories.crossHand.count;

  const bigrams: BigramStat[] = [...groups.entries()]
    .map(([bigram, times]) => ({
      bigram,
      count: times.length,
      medianMs: median(times),
      minMs: Math.min(...times),
      maxMs: Math.max(...times),
      slow: false,
      category: categoryOf.get(bigram) ?? null,
    }))
    .sort((a, b) => b.medianMs - a.medianMs);
  const repeated = bigrams.filter((b) => b.count >= MIN_BIGRAM_OCCURRENCES).map((b) => b.medianMs).sort((a, b) => a - b);
  const slowThreshold = repeated.length ? repeated[Math.min(Math.floor(repeated.length * SLOW_BIGRAM_PERCENTILE), repeated.length - 1)] : Infinity;
  for (const b of bigrams) b.slow = b.medianMs >= slowThreshold && b.count >= MIN_BIGRAM_OCCURRENCES;

  // Per-key timing for the keyboard heatmap: interval from the previous press to this key.
  const intoKey = new Map<string, number[]>();
  const pressCount = new Map<string, number>();
  presses.forEach((press, i) => {
    const key = press.key.length === 1 ? press.key.toLowerCase() : press.key;
    pressCount.set(key, (pressCount.get(key) ?? 0) + 1);
    if (i === 0) return;
    const dt = press.t - presses[i - 1].t;
    if (dt > pauseThreshold) return;
    if (!intoKey.has(key)) intoKey.set(key, []);
    intoKey.get(key)!.push(dt);
  });
  const keys: KeyStat[] = [...pressCount.entries()].map(([key, count]) => ({
    key,
    presses: count,
    medianMs: median(intoKey.get(key) ?? []),
    holdMs: median(holdsByKey.get(key) ?? []),
  }));

  // Layer 3: finger workload
  const fingerCounts = new Map<string, number>();
  for (const press of presses) {
    const finger = fingerOf(press.index, press.key);
    if (!finger || finger[2] === 0) continue;
    const label = `${finger[0]} ${finger[1]}`;
    fingerCounts.set(label, (fingerCounts.get(label) ?? 0) + 1);
  }
  const fused = [...fingerCounts.values()].reduce((a, b) => a + b, 0);
  const fingers = [...fingerCounts.entries()].map(([label, count]) => ({ label, count, share: count / Math.max(fused, 1) })).sort((a, b) => b.count - a.count);

  // Backspace backtrace: what was deleted, what preceded it, and what was typed instead.
  const names = presses.map((p) => p.key);
  const errorCounts = new Map<string, number>();
  const intendedBy = new Map<string, Map<string, number>>();
  let backspaces = 0;
  const lower = (key: string | undefined) => (key && key.length === 1 ? key.toLowerCase() : key);
  names.forEach((name, i) => {
    if (name !== 'backspace') return;
    let j = i - 1;
    while (j >= 0 && names[j] === 'backspace') j--;
    if (j < 0) return;
    const deleted = names[j];
    const preceding = j >= 1 ? names[j - 1] : undefined;
    let k = i + 1;
    while (k < names.length && names[k] === 'backspace') k++;
    const intended = k < names.length ? names[k] : undefined;
    if (!(isLetter(deleted) || isLetter(intended ?? ''))) return;
    backspaces++;
    if (!preceding || !isLetter(preceding) || !isLetter(deleted)) return;
    const pair = lower(preceding)! + lower(deleted)!;
    errorCounts.set(pair, (errorCounts.get(pair) ?? 0) + 1);
    if (intended && isLetter(intended)) {
      if (!intendedBy.has(pair)) intendedBy.set(pair, new Map());
      const target = lower(preceding)! + lower(intended)!;
      intendedBy.get(pair)!.set(target, (intendedBy.get(pair)!.get(target) ?? 0) + 1);
    }
  });
  const errors = [...errorCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([errorBigram, count]) => {
      const targets = [...(intendedBy.get(errorBigram)?.entries() ?? [])].sort((a, b) => b[1] - a[1]);
      return { errorBigram, count, intended: targets[0]?.[0] ?? null };
    });

  return {
    presses: presses.length,
    letters: letters.length,
    typingSeconds,
    ikiMedianMs: ikiMedian,
    ikiP25Ms: ikiP25,
    holdMedianMs: median(holds),
    pauseThresholdMs: Number.isFinite(pauseThreshold) ? pauseThreshold : 0,
    pauseCount: pauses.length,
    pauseSeconds,
    wpm,
    bigrams,
    uniqueBigrams: bigrams.length,
    bigramOccurrences: occurrences,
    slowThresholdMs: Number.isFinite(slowThreshold) ? slowThreshold : 0,
    categories,
    alternation: known ? categories.crossHand.count / known : null,
    keys,
    fingers,
    errors,
    backspaces,
  };
}

export { mean };
