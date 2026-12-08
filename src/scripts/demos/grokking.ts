// Grokking scrubber: train and test accuracy over training steps, and the number embeddings at the
// same step for both runs, all from the visualiser's own run files.
import data from '../../data/grokking-curves.json';
import { announce, el, fmt, pct, segmented, svg } from './dom';
import type { DemoContext, DemoHandle } from './loader';

type RunKey = 'baseline' | 'noDecay';
// The chart is drawn at the size it is shown, so its labels stay readable on a phone.
let W = 720;
let H = 340;
const M = { l: 46, r: 52, t: 30, b: 30 };
const X_MAX = Math.log10(data.baseline.totalSteps);
const x = (step: number) => M.l + (Math.log10(step) / X_MAX) * (W - M.l - M.r);
const y = (acc: number) => M.t + (1 - acc) * (H - M.t - M.b);
const path = (steps: number[], values: number[]) => steps.map((s, i) => `${i ? 'L' : 'M'}${x(s).toFixed(1)},${y(values[i]).toFixed(1)}`).join('');

// Embedding snapshots are fetched when the demo opens; they are not part of the page or this script.
const EMBEDDINGS_URL = '/demos/grokking-embeddings.json';
interface Snapshots {
  steps: number[];
  /** One array per snapshot: x0, y0, x1, y1, ... for the numbers 0 to p - 1. */
  xy: number[][];
}
const BOX = 220;
const SPARK = { w: BOX, h: 46, pad: 5 };
// Colour by value: one hue, darker for small numbers and lighter for large ones.
const shade = (value: number, p: number) => {
  const t = value / (p - 1);
  const mix = (a: number, b: number) => Math.round(a + (b - a) * t);
  return `rgb(${mix(72, 240)},${mix(88, 242)},${mix(196, 255)})`;
};

/** One run's embedding scatter with its test-accuracy curve and a step marker underneath. */
function embeddingPanel(runKey: RunKey, label: string) {
  const seed = data[runKey].seeds[0];
  const p = data[runKey].p;
  const id = `grok-emb-${runKey}`;
  const plot = svg('svg', { class: 'dm-chart gk-emb', viewBox: `0 0 ${BOX} ${BOX}`, role: 'img', 'aria-labelledby': id });
  const title = svg('title', { id });
  const dots = svg('g');
  plot.append(title, svg('rect', { class: 'gk-emb__frame', x: 0.5, y: 0.5, width: BOX - 1, height: BOX - 1, rx: 8 }), dots);
  const sx = (step: number) => SPARK.pad + (Math.log10(step) / X_MAX) * (SPARK.w - SPARK.pad * 2);
  const sy = (acc: number) => SPARK.pad + (1 - acc) * (SPARK.h - SPARK.pad * 2);
  const spark = svg('svg', { class: 'dm-chart gk-spark', viewBox: `0 0 ${SPARK.w} ${SPARK.h}`, 'aria-hidden': 'true' });
  const marker = svg('line', { class: 'dm-cross', y1: 2, y2: SPARK.h - 2 });
  const markerDot = svg('circle', { class: 'dm-dot dm-dot--b', r: 3.5 });
  spark.append(
    svg('line', { class: 'gk-spark__base', x1: SPARK.pad, x2: SPARK.w - SPARK.pad, y1: sy(0), y2: sy(0) }),
    svg('path', { class: 'dm-line dm-line--b', d: seed.steps.map((step, i) => `${i ? 'L' : 'M'}${sx(step).toFixed(1)},${sy(seed.test[i]).toFixed(1)}`).join('') }),
    marker,
    markerDot,
  );
  const status = el('p', { class: 'gk-emb__status' });
  const figure = el('figure', { class: 'gk-panel' }, el('figcaption', { class: 'dm-label', text: label }), plot, spark, status);

  let snapshots: Snapshots | null = null;
  let scale = 1;
  let shown = -1;
  let circles: SVGCircleElement[] = [];
  const at = (value: number) => BOX / 2 + value * scale;

  return {
    figure,
    status,
    load(next: Snapshots) {
      snapshots = next;
      // Fixed, equal scale on both axes for the whole run, so distances are comparable between snapshots.
      let extent = 0;
      for (const frame of next.xy) for (const value of frame) extent = Math.max(extent, Math.abs(value));
      scale = (BOX / 2 - 10) / extent;
      circles = Array.from({ length: p }, (_, value) => {
        const dot = svg('circle', { r: 3.4, fill: shade(value, p), class: 'gk-emb__dot' });
        dot.append(svg('title', { text: `number ${value}` }));
        return dot;
      });
      dots.replaceChildren(...circles);
      shown = -1;
    },
    /** Shows the latest snapshot at or before `step`: the panel never shows the future. */
    show(step: number) {
      let acc = seed.test[0];
      for (let i = 0; i < seed.steps.length && seed.steps[i] <= step; i++) acc = seed.test[i];
      marker.setAttribute('x1', String(sx(step)));
      marker.setAttribute('x2', String(sx(step)));
      markerDot.setAttribute('cx', String(sx(step)));
      markerDot.setAttribute('cy', String(sy(acc)));
      if (!snapshots) return;
      let frame = 0;
      while (frame + 1 < snapshots.steps.length && snapshots.steps[frame + 1] <= step) frame++;
      const text = `${label}, seed ${seed.seed}: snapshot at step ${fmt(snapshots.steps[frame])}, test accuracy ${pct(acc)}`;
      status.replaceChildren('snapshot at step ', el('b', { text: fmt(snapshots.steps[frame]) }), ' · test ', el('b', { text: pct(acc) }));
      title.textContent = `${text}. The ${p} number embeddings in two dimensions.`;
      if (frame === shown) return;
      shown = frame;
      const xy = snapshots.xy[frame];
      circles.forEach((dot, value) => {
        dot.setAttribute('cx', at(xy[value * 2]).toFixed(1));
        // Screen y grows downwards.
        dot.setAttribute('cy', at(-xy[value * 2 + 1]).toFixed(1));
      });
    },
  };
}

function mount(stage: HTMLElement, { reduced }: DemoContext): DemoHandle {
  let runKey: RunKey = 'baseline';
  let seedIndex = 0;
  let index = 0;
  let timer = 0;
  let playing = false;

  const chart = svg('svg', { class: 'dm-chart', role: 'img', 'aria-labelledby': 'grok-chart-title' });
  const title = svg('title', { id: 'grok-chart-title', text: 'Train and test accuracy against training step, on a log scale' });
  const axes = svg('g', { class: 'dm-axes', 'aria-hidden': 'true' });
  const others = svg('g', { class: 'dm-line dm-line--ghost' });
  const grokLine = svg('line', { class: 'dm-mark-line' });
  const grokText = svg('text', { class: 'dm-mark-text' });
  const trainLine = svg('path', { class: 'dm-line dm-line--a' });
  const testLine = svg('path', { class: 'dm-line dm-line--b' });
  const trainLabel = svg('text', { class: 'dm-direct', text: 'train' });
  const testLabel = svg('text', { class: 'dm-direct', text: 'test' });
  const cross = svg('line', { class: 'dm-cross' });
  const trainDot = svg('circle', { class: 'dm-dot dm-dot--a', r: 5 });
  const testDot = svg('circle', { class: 'dm-dot dm-dot--b', r: 5 });
  chart.append(title, axes, others, grokLine, grokText, trainLine, testLine, trainLabel, testLabel, cross, trainDot, testDot);

  const readout = el('p', { class: 'dm-readout', 'aria-live': 'off' });
  const note = el('p', { class: 'dm-note' });
  const slider = el('input', { type: 'range', class: 'dm-range', min: 0, step: 1, id: 'grok-step', 'aria-describedby': 'grok-readout' });
  readout.id = 'grok-readout';
  const play = el('button', { type: 'button', class: 'btn dm-play', text: 'Play' });
  const seedControl = el('div');

  const current = () => data[runKey].seeds[seedIndex];

  // Embeddings: both runs side by side, driven by the same slider.
  const panels = [embeddingPanel('baseline', 'Weight decay 1.0'), embeddingPanel('noDecay', 'Weight decay 0')];
  for (const panel of panels) panel.status.textContent = 'Loading the embedding snapshots…';
  const ramp = el('p', { class: 'gk-ramp dm-label' }, 'colour: number 0 ', el('span', { class: 'gk-ramp__bar', 'aria-hidden': 'true' }), ` ${data.baseline.p - 1}`);
  const embeddings = el(
    'div',
    { class: 'gk-embeddings' },
    el('h4', { class: 'dm-sub', text: `The ${data.baseline.p} number embeddings at this step` }),
    el('div', { class: 'gk-panels' }, ...panels.map((panel) => panel.figure)),
    ramp,
    el('p', { class: 'dm-note', text: 'Each dot is one of the numbers 0 to 96, placed by the first two principal components of that run’s final embeddings. Under each plot is that run’s test accuracy (seed 0) with a marker at the current step. With weight decay the dots settle into rings as test accuracy jumps; without it they stay a cloud.' }),
  );
  fetch(EMBEDDINGS_URL)
    .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
    .then((loaded: { baseline: Snapshots; noDecay: Snapshots }) => {
      panels[0].load(loaded.baseline);
      panels[1].load(loaded.noDecay);
      stage.dataset.embeddings = 'ready';
      move();
    })
    .catch(() => {
      for (const panel of panels) panel.status.textContent = 'The embedding snapshots could not be loaded.';
      stage.dataset.embeddings = 'failed';
    });

  function drawSeeds() {
    seedControl.replaceChildren(
      segmented(
        'grok-seed',
        'Seed',
        data[runKey].seeds.map((s, i) => ({ value: String(i), label: `Seed ${s.seed}` })),
        String(seedIndex),
        (value) => {
          seedIndex = Number(value);
          draw();
        },
      ),
    );
  }

  function layout() {
    W = Math.round(Math.min(Math.max(stage.clientWidth || 720, 300), 760));
    H = W < 520 ? 250 : 340;
    chart.setAttribute('viewBox', `0 0 ${W} ${H}`);
    axes.replaceChildren();
    for (const acc of [0, 0.25, 0.5, 0.75, 1]) {
      axes.append(svg('line', { x1: M.l, x2: W - M.r, y1: y(acc), y2: y(acc) }), svg('text', { x: M.l - 8, y: y(acc) + 4, 'text-anchor': 'end', text: `${acc * 100}%` }));
    }
    for (const step of [1, 10, 100, 1000, 10000]) {
      axes.append(svg('text', { x: x(step), y: H - 10, 'text-anchor': 'middle', text: step >= 1000 ? `${step / 1000}k` : String(step) }));
    }
    for (const line of [grokLine, cross]) {
      line.setAttribute('y1', String(M.t));
      line.setAttribute('y2', String(H - M.b));
    }
    grokText.setAttribute('y', String(M.t - 10));
  }

  function draw() {
    const run = current();
    trainLine.setAttribute('d', path(run.steps, run.train));
    testLine.setAttribute('d', path(run.steps, run.test));
    others.replaceChildren(...data[runKey].seeds.filter((_, i) => i !== seedIndex).map((s) => svg('path', { d: path(s.steps, s.test) })));
    const last = run.steps.length - 1;
    const trainEnd = y(run.train[last]);
    const testEnd = y(run.test[last]);
    // Keep the two end labels apart when both curves finish at 100%.
    const apart = Math.abs(trainEnd - testEnd) < 14;
    trainLabel.setAttribute('x', String(W - M.r + 8));
    testLabel.setAttribute('x', String(W - M.r + 8));
    trainLabel.setAttribute('y', String(trainEnd + (apart ? -3 : 4)));
    testLabel.setAttribute('y', String(testEnd + (apart ? 12 : 4)));
    if (run.grokStep) {
      const gx = x(run.grokStep);
      grokLine.setAttribute('x1', String(gx));
      grokLine.setAttribute('x2', String(gx));
      grokText.setAttribute('x', String(Math.min(gx + 4, W - M.r)));
      grokText.setAttribute('text-anchor', 'end');
      grokText.textContent = `95% test at step ${fmt(run.grokStep)}`;
      grokLine.removeAttribute('display');
      note.textContent = `Seed ${run.seed}: test accuracy first reaches 95% at step ${fmt(run.grokStep)}. Faint lines are the other two seeds.`;
    } else {
      grokLine.setAttribute('display', 'none');
      grokText.textContent = '';
      note.textContent = `Seed ${run.seed}: test accuracy never reaches 95% within ${fmt(data[runKey].totalSteps)} steps; it ends at ${pct(run.finalTest, 2)}.`;
    }
    slider.max = String(last);
    index = Math.min(index, last);
    slider.value = String(index);
    move();
  }

  function move() {
    const run = current();
    const step = run.steps[index];
    const cx = x(step);
    cross.setAttribute('x1', String(cx));
    cross.setAttribute('x2', String(cx));
    trainDot.setAttribute('cx', String(cx));
    trainDot.setAttribute('cy', String(y(run.train[index])));
    testDot.setAttribute('cx', String(cx));
    testDot.setAttribute('cy', String(y(run.test[index])));
    readout.replaceChildren(
      el('span', {}, 'Step ', el('b', { text: fmt(step) })),
      el('span', { class: 'dm-key dm-key--a' }, 'train ', el('b', { text: pct(run.train[index]) })),
      el('span', { class: 'dm-key dm-key--b' }, 'test ', el('b', { text: pct(run.test[index]) })),
    );
    slider.setAttribute('aria-valuetext', `step ${fmt(step)}, train ${pct(run.train[index])}, test ${pct(run.test[index])}`);
    for (const panel of panels) panel.show(step);
  }

  function stop() {
    playing = false;
    clearInterval(timer);
    play.textContent = 'Play';
  }
  function start() {
    if (index >= current().steps.length - 1) index = 0;
    playing = true;
    play.textContent = 'Pause';
    timer = window.setInterval(() => {
      if (index >= current().steps.length - 1) return stop();
      index += 1;
      slider.value = String(index);
      move();
    }, 45);
  }

  slider.addEventListener('input', () => {
    stop();
    index = Number(slider.value);
    move();
  });
  play.addEventListener('click', () => (playing ? stop() : start()));
  chart.addEventListener('pointermove', (event) => {
    if (playing) return;
    const box = chart.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * W;
    const run = current();
    let best = 0;
    for (let i = 1; i < run.steps.length; i++) if (Math.abs(x(run.steps[i]) - px) < Math.abs(x(run.steps[best]) - px)) best = i;
    index = best;
    slider.value = String(index);
    move();
  });

  const runControl = segmented(
    'grok-run',
    'Run',
    [
      { value: 'baseline', label: 'Weight decay 1.0' },
      { value: 'noDecay', label: 'No weight decay' },
    ],
    runKey,
    (value) => {
      stop();
      runKey = value as RunKey;
      drawSeeds();
      draw();
    },
  );

  const controls = el('div', { class: 'dm-controls' }, runControl, seedControl);
  const scrub = el('div', { class: 'dm-scrub' }, el('label', { class: 'dm-label', for: 'grok-step', text: 'Training step (log scale)' }), slider);
  if (!reduced) scrub.append(play);
  stage.append(controls, chart, scrub, readout, note, embeddings);

  // Start at the step where the default seed groks, so the gap between the curves is visible.
  index = current().steps.indexOf(current().grokStep ?? 1);
  stage.hidden = false;
  layout();
  drawSeeds();
  draw();
  let width = stage.clientWidth;
  new ResizeObserver(() => {
    if (stage.clientWidth === width || !stage.clientWidth) return;
    width = stage.clientWidth;
    layout();
    draw();
  }).observe(stage);
  return { pause: stop };
}

announce('grokking', mount);
