// Extract the demo datasets for Serial Typist, grokking and superposition from local checkouts.
//   node scripts/demo-data/extract.mjs
// Paths can be overridden with TYPIST_DIR, GROKKING_DIR and SUPERPOSITION_DIR.
// Every value is copied from a result file; the checks below fail if a file no longer
// reproduces the numbers quoted in that project's README.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const home = homedir();
const TYPIST = process.env.TYPIST_DIR ?? join(home, 'skape/serial_typist');
const GROKKING = process.env.GROKKING_DIR ?? join(home, 'Documents/grokking_visualiser/grokking-visualiser');
const SUPERPOSITION = process.env.SUPERPOSITION_DIR ?? join(home, 'Documents/toy-models-superposition/toy-models-superposition');
const out = new URL('../../src/data/', import.meta.url).pathname;

const commit = (dir) => execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const csv = (path) => {
  const [head, ...lines] = readFileSync(path, 'utf8').trim().split(/\r?\n/);
  const keys = head.split(',');
  return lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [keys[i], cell])));
};
const write = (name, value) => writeFileSync(join(out, name), JSON.stringify(value) + '\n');

// ---------------------------------------------------------------- Serial Typist
{
  const SESSION = '20260424_121126';
  const dir = join(TYPIST, 'sessions', SESSION);
  const keystrokes = csv(join(dir, 'keystrokes.csv'));
  const fused = csv(join(dir, 'events_v2.csv'));
  const labels = csv(join(dir, 'labels.csv'));
  const analysis = json(join(dir, 'analysis.json'));
  const meta = json(join(dir, 'metadata.json'));

  // Presses and releases in the order they were logged. Times are milliseconds, as logged.
  const events = keystrokes.map((row) => [Math.round(Number(row.t_mono) * 1e6) / 1e3, row.event === 'press' ? 1 : 0, row.key]);
  assert.equal(events.filter((e) => e[1] === 1).length, meta.press_count);

  // The camera pipeline's finger for each press (fuse_v2.py), keyed by press time, as analyze.py matches them.
  const byTime = new Map(fused.map((row) => [Number(row.t_mono).toFixed(6), row]));
  const fingers = keystrokes
    .filter((row) => row.event === 'press')
    .map((row) => {
      const e = byTime.get(Number(row.t_mono).toFixed(6));
      if (!e || !e.hand || !e.finger) return null;
      return [e.hand, e.finger, e.method === 'motion_p2' || e.method === 'motion_p1_fallback' ? 1 : 0];
    });

  // Accuracy on the hand-labelled subset (label.py), skipped events excluded.
  const labelled = labels.filter((row) => row.true_finger && row.true_finger !== 'SKIP');
  const score = (v) => ({
    finger: labelled.filter((r) => r[`${v}_hand`] === r.true_hand && r[`${v}_finger`] === r.true_finger).length,
    hand: labelled.filter((r) => r[`${v}_hand`] === r.true_hand).length,
  });
  const accuracy = { n: labelled.length, v2: score('v2'), v2wrist: score('v2w') };
  assert.equal(accuracy.n, 66);
  assert.equal(((100 * accuracy.v2.finger) / 66).toFixed(1), '84.8');
  assert.equal(((100 * accuracy.v2.hand) / 66).toFixed(1), '97.0');
  assert.equal(((100 * accuracy.v2wrist.finger) / 66).toFixed(1), '80.3');

  // When each video frame was captured (frame_timestamps.csv), on the same clock as the key presses.
  // The overlay video plays these frames at a fixed 30 per second, so frame k is at k / 30 s of video.
  // Stored as the first frame's time and whole-millisecond steps between frames.
  const frameMs = csv(join(dir, 'frame_timestamps.csv')).map((row) => Math.round(Number(row.t_mono) * 1000));
  assert.ok(frameMs.every((t, i) => i === 0 || t >= frameMs[i - 1]), 'frame times must not go backwards');
  assert.ok(frameMs[0] < events[0][0] && frameMs.at(-1) > events.at(-1)[0], 'the video must cover every key event');
  const frames = { fps: 30, startMs: frameMs[0], stepsMs: frameMs.slice(1).map((t, i) => t - frameMs[i]) };

  write('typist-session.json', {
    source: { repository: 'skape007-ult/serial_typist', commit: commit(TYPIST), session: SESSION },
    recorded: meta.start_time_iso.slice(0, 10),
    events,
    fingers,
    frames,
  });
  write('typist-report.json', {
    source: { repository: 'skape007-ult/serial_typist', commit: commit(TYPIST), session: SESSION, file: `sessions/${SESSION}/analysis.json` },
    recorded: meta.start_time_iso.slice(0, 10),
    accuracy,
    timing: analysis.timing,
    bigrams: analysis.bigrams,
    fingerWorkload: analysis.finger_workload,
    keyConsistency: analysis.key_consistency,
    errorPatterns: analysis.error_patterns,
    ergonomicDeviations: analysis.ergonomic_deviations,
  });
  console.log(`typist: ${events.length} events, ${fingers.filter(Boolean).length} presses with a finger, labelled ${accuracy.v2.finger}/${accuracy.n}`);
}

// ---------------------------------------------------------------- Grokking
{
  const dir = join(GROKKING, 'site/data/runs');
  const firstAbove = (run) => run.steps[run.test_acc.findIndex((v) => v >= 0.95)] ?? null;
  const pack = (file) => {
    const run = json(join(dir, file));
    const seeds = [{ seed: run.config.seed, steps: run.steps, train_acc: run.train_acc, test_acc: run.test_acc }, ...run.seed_runs];
    return {
      weightDecay: run.config.weight_decay,
      trainFrac: run.config.train_frac,
      p: run.config.p,
      totalSteps: run.config.steps,
      seeds: seeds.map((s) => ({
        seed: s.seed,
        steps: s.steps,
        train: s.train_acc,
        test: s.test_acc,
        grokStep: firstAbove(s),
        finalTest: s.test_acc.at(-1),
      })),
    };
  };
  const baseline = pack('baseline.json');
  const noDecay = pack('no_decay.json');
  // README: "at step 4,216, 5,785 and 9,868 in three seeds"; no weight decay: "never", 3.0% / 4.1% / 4.3%.
  assert.deepEqual(baseline.seeds.map((s) => s.grokStep), [9868, 5785, 4216]);
  assert.deepEqual(noDecay.seeds.map((s) => s.grokStep), [null, null, null]);
  assert.deepEqual(noDecay.seeds.map((s) => (100 * s.finalTest).toFixed(1)), ['3.0', '4.0', '4.3']);
  write('grokking-curves.json', {
    source: { repository: 'skape007-ult/grokking-visualiser', commit: commit(GROKKING), files: ['site/data/runs/baseline.json', 'site/data/runs/no_decay.json'] },
    baseline,
    noDecay,
  });

  // Embedding snapshots: the 97 number embeddings of seed 0 in each run's fixed 2-D PCA basis, as the
  // visualiser exports them. Copied value for value; `xy` is x0, y0, x1, y1, ... for the numbers 0 to 96.
  // Written to public/ so the page fetches it only when the demo is opened.
  const frames = (file) => {
    const run = json(join(dir, file));
    assert.ok(run.embedding_frames.every((f) => f.coords.length === run.config.p));
    return {
      weightDecay: run.config.weight_decay,
      seed: run.config.seed,
      steps: run.embedding_frames.map((f) => f.step),
      xy: run.embedding_frames.map((f) => f.coords.flat()),
    };
  };
  const embeddings = { baseline: frames('baseline.json'), noDecay: frames('no_decay.json') };
  assert.equal(embeddings.baseline.steps.at(-1), baseline.totalSteps);
  assert.equal(embeddings.noDecay.steps.at(-1), noDecay.totalSteps);
  writeFileSync(
    new URL('../../public/demos/grokking-embeddings.json', import.meta.url),
    JSON.stringify({
      source: { repository: 'skape007-ult/grokking-visualiser', commit: commit(GROKKING), files: ['site/data/runs/baseline.json', 'site/data/runs/no_decay.json'] },
      p: baseline.p,
      ...embeddings,
    }) + '\n',
  );
  console.log(`grokking: baseline ${baseline.seeds.map((s) => s.grokStep)}, no decay final ${noDecay.seeds.map((s) => s.finalTest)}`);
  console.log(`grokking embeddings: ${embeddings.baseline.steps.length} and ${embeddings.noDecay.steps.length} snapshots`);
}

// ---------------------------------------------------------------- Toy Models of Superposition
{
  const p2 = json(join(SUPERPOSITION, 'results/phase2.json'));
  const p1 = json(join(SUPERPOSITION, 'results/phase1.json'));
  const flat = (grid) => grid.map((row) => row.join('')).join('');
  let agree = 0;
  for (let i = 0; i < p2.grid; i++) for (let j = 0; j < p2.grid; j++) if (p2.class_majority[i][j] === p2.theory_class[i][j]) agree++;
  assert.equal(agree, 777);
  assert.equal(agree / p2.grid ** 2, p2.agreement_majority_vs_theory);
  assert.equal(p2.agreement_majority_vs_theory.toFixed(2), '0.86');
  write('superposition-phase.json', {
    source: { repository: 'skape007-ult/toy-models-superposition', commit: commit(SUPERPOSITION), files: ['results/phase2.json', 'results/phase1.json'] },
    phase2: {
      n: p2.n,
      m: p2.m,
      grid: p2.grid,
      seeds: p2.seeds,
      threshold: p2.thresh,
      relImportance: p2.rel_importance,
      density: p2.density,
      classNames: p2.class_names,
      // Row-major, density rows by importance columns, one digit per cell.
      majority: flat(p2.class_majority),
      theory: flat(p2.theory_class),
      perSeed: p2.classes_per_seed.map(flat),
      agreement: p2.agreement_majority_vs_theory,
      agreeingCells: agree,
    },
    phase1: {
      n: p1.n,
      m: p1.m,
      importance: p1.importance,
      representedThreshold: p1.represented_thresh,
      summary: p1.summary.map((row) => ({
        sparsity: row.sparsity,
        represented: row.n_represented_all_seeds,
        representedMean: row.n_represented_mean,
        inSuperpositionMean: row.n_in_superposition_mean,
        dimsPerFeatureMean: row.dims_per_feature_mean,
      })),
      // ||W_i|| per feature for the figure seed, one row per sparsity.
      norms: p1.sparsities.map((s) => p1.runs.find((run) => run.seed === p1.figure_seed && run.sparsity === s).norms.map((v) => Math.round(v * 1e4) / 1e4)),
    },
  });
  console.log(`superposition: ${agree}/900 cells agree (${p2.agreement_majority_vs_theory.toFixed(4)}); represented ${p1.summary.map((r) => r.n_represented_all_seeds.join('/')).join(' ')}`);
}
