// The TypeScript port of analyze.py must reproduce the repository's own analysis.json
// for the recorded session, number for number.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { analyse, canonicalFinger, type Assignment, type KeyEvent } from '../src/scripts/demos/typist-analysis';

const load = (name: string) => JSON.parse(readFileSync(new URL(`../src/data/${name}`, import.meta.url), 'utf8'));
const session = load('typist-session.json') as { events: KeyEvent[]; fingers: Assignment[] };
const report = load('typist-report.json');
const r1 = (value: number) => Math.round(value * 10) / 10;

test.describe('typing analysis port', () => {
  // analysis.json for this session predates the pause filter on bigrams (see Options.dropPauses).
  const result = analyse(session.events, (index) => session.fingers[index], { dropPauses: false });

  test('timing and words per minute match analysis.json', () => {
    const t = report.timing;
    expect(result.presses).toBe(t.total_presses);
    expect(result.letters).toBe(t.total_letter_presses);
    expect(Math.round(result.typingSeconds * 100) / 100).toBe(t.typing_time_seconds);
    expect(r1(result.ikiMedianMs)).toBe(t.iki_median_ms);
    expect(r1(result.ikiP25Ms)).toBe(t.iki_p25_ms);
    expect(r1(result.holdMedianMs)).toBe(t.press_duration_median_ms);
    expect(r1(result.pauseThresholdMs)).toBe(t.pause_threshold_ms);
    expect(result.pauseCount).toBe(t.pause_count);
    expect(Math.round(result.pauseSeconds * 100) / 100).toBe(t.pause_total_seconds);
    expect({ burst: r1(result.wpm.burst), active: r1(result.wpm.active), raw: r1(result.wpm.raw), peak: r1(result.wpm.peak) }).toEqual(t.wpm);
  });

  test('bigrams match analysis.json', () => {
    const b = report.bigrams;
    expect(result.uniqueBigrams).toBe(b.total_unique);
    expect(result.bigramOccurrences).toBe(b.total_occurrences);
    expect(r1(result.slowThresholdMs)).toBe(b.slow_threshold_ms);
    expect(result.bigrams.filter((x) => x.slow).length).toBe(b.slow_count);
    expect(result.bigrams.slice(0, 10).map((x) => [x.bigram, x.count, r1(x.medianMs), x.slow])).toEqual(
      b.top_slow.map((x: { bigram: string; count: number; median_ms: number; is_slow: boolean }) => [x.bigram, x.count, x.median_ms, x.is_slow]),
    );
    expect({
      same_finger: result.categories.sameFinger.count,
      same_hand_diff_finger: result.categories.sameHand.count,
      cross_hand: result.categories.crossHand.count,
      unknown: result.categories.unknown.count,
    }).toEqual(b.category_counts);
    expect({
      cross_hand: r1(result.categories.crossHand.medianMs),
      same_hand_diff_finger: r1(result.categories.sameHand.medianMs),
      same_finger: r1(result.categories.sameFinger.medianMs),
    }).toEqual(b.category_medians_ms);
  });

  test('finger workload and error patterns match analysis.json', () => {
    expect(result.fingers.map((f) => [f.label, f.count])).toEqual(report.fingerWorkload.map((f: { finger: string; count: number }) => [f.finger, f.count]));
    expect(result.errors.map((e) => [e.errorBigram, e.count])).toEqual(
      report.errorPatterns.top_error_bigrams.map((e: { error_bigram: string; count: number }) => [e.error_bigram, e.count]),
    );
  });

  test('standard fingering covers the letter keys', () => {
    for (const key of 'abcdefghijklmnopqrstuvwxyz') expect(canonicalFinger(key), key).not.toBeNull();
    expect(canonicalFinger('F')).toEqual(['Left', 'index', 1]);
    expect(canonicalFinger('backspace')).toEqual(['Right', 'pinky', 1]);
    expect(canonicalFinger(' ')).toBeNull();
  });
});
