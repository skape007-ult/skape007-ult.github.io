// Hoverable n=2, m=1 phase diagram (empirical majority vs theory) and the Phase 1 sparsity sweep.
import data from '../../data/superposition-phase.json';
import { announce, el, fmt, svg } from './dom';
import type { DemoHandle } from './loader';

const { phase2: p2, phase1: p1 } = data;
const N = p2.grid;
const CELL = 10;
const SIZE = N * CELL;
const cls = (grid: string, row: number, col: number) => Number(grid[row * N + col]);
const sig = (value: number) => (value >= 1 ? fmt(value, 2) : value.toPrecision(2));

function mount(stage: HTMLElement): DemoHandle {
  let row = 14;
  let col = 14;
  const cursors: SVGRectElement[] = [];

  function panel(title: string, grid: string, id: string) {
    const chart = svg('svg', { viewBox: `-34 -4 ${SIZE + 40} ${SIZE + 34}`, class: 'dm-chart sp-grid', role: 'img', 'aria-labelledby': id });
    chart.append(svg('title', { id, text: `${title}: class of each cell by relative importance and feature density` }));
    const cells = svg('g');
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        // Row 0 is density 1 and sits at the bottom, as in the repository's figure.
        const rect = svg('rect', { x: c * CELL, y: (N - 1 - r) * CELL, width: CELL, height: CELL, class: `sp-c${cls(grid, r, c)}`, 'data-r': r, 'data-c': c });
        if (cls(p2.majority, r, c) !== cls(p2.theory, r, c)) rect.classList.add('sp-diff');
        cells.append(rect);
      }
    }
    const cursor = svg('rect', { width: CELL, height: CELL, class: 'sp-cursor' });
    cursors.push(cursor);
    const axis = svg('g', { class: 'dm-axes', 'aria-hidden': 'true' });
    for (const [value, at] of [[0.1, 0], [1, 14.5], [10, 29]] as const) axis.append(svg('text', { x: at * CELL + CELL / 2, y: SIZE + 14, 'text-anchor': 'middle', text: String(value) }));
    for (const [value, at] of [[1, 0], [0.1, 14.5], [0.01, 29]] as const) axis.append(svg('text', { x: -6, y: (N - 1 - at) * CELL + CELL / 2 + 4, 'text-anchor': 'end', text: String(value) }));
    chart.append(cells, cursor, axis);
    chart.addEventListener('pointermove', (event) => {
      const target = event.target as Element;
      if (!target.hasAttribute('data-r')) return;
      row = Number(target.getAttribute('data-r'));
      col = Number(target.getAttribute('data-c'));
      update();
    });
    return el('figure', { class: 'sp-panel' }, el('figcaption', { class: 'dm-label', text: title }), chart);
  }

  const readout = el('p', { class: 'dm-readout sp-readout', 'aria-live': 'polite' });
  const grids = el(
    'div',
    { class: 'sp-grids', tabindex: 0, role: 'group', 'aria-label': 'Phase diagram. Use the arrow keys to move between cells.' },
    panel('Empirical (majority of 3 seeds)', p2.majority, 'sp-empirical'),
    panel('Theory (best of 3 solution families)', p2.theory, 'sp-theory'),
  );

  function update() {
    for (const cursor of cursors) {
      cursor.setAttribute('x', String(col * CELL));
      cursor.setAttribute('y', String((N - 1 - row) * CELL));
    }
    const empirical = cls(p2.majority, row, col);
    const theory = cls(p2.theory, row, col);
    const seeds = p2.perSeed.map((grid) => p2.classNames[cls(grid, row, col)]);
    const unanimous = seeds.every((name) => name === seeds[0]);
    readout.replaceChildren(
      el('span', {}, 'importance ', el('b', { text: sig(p2.relImportance[col]) })),
      el('span', {}, 'density ', el('b', { text: sig(p2.density[row]) })),
      el('span', {}, 'empirical ', el('b', { text: p2.classNames[empirical] }), unanimous ? ' (all 3 seeds)' : ` (seeds: ${seeds.join(', ')})`),
      el('span', {}, 'theory ', el('b', { text: p2.classNames[theory] })),
      el('span', {}, el('b', { text: empirical === theory ? 'agree' : 'disagree' })),
    );
  }

  grids.addEventListener('keydown', (event) => {
    const moves: Record<string, [number, number]> = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    row = Math.min(Math.max(row + move[0], 0), N - 1);
    col = Math.min(Math.max(col + move[1], 0), N - 1);
    update();
  });

  const disagree = N * N - p2.agreeingCells;
  const toggle = el('input', { type: 'checkbox', id: 'sp-diff' });
  toggle.addEventListener('change', () => grids.classList.toggle('sp-grids--diff', toggle.checked));
  const legend = el(
    'ul',
    { class: 'sp-legend' },
    ...p2.classNames.map((name, i) => el('li', {}, el('span', { class: `sp-swatch sp-c${i}` }), name)),
  );
  const options = el('div', { class: 'dm-controls sp-options' }, legend, el('label', { class: 'sp-check', for: 'sp-diff' }, toggle, ` Mark the ${disagree} cells where they disagree`));

  // Phase 1: feature norms at each sparsity, with the repository's 0.5 threshold.
  // Drawn at the size it is shown, so the axis stays readable on a phone.
  let BW = 600;
  const BH = 150;
  const bars = svg('svg', { class: 'dm-chart', role: 'img', 'aria-labelledby': 'sp-bars-title' });
  const top = 1.4;
  const by = (value: number) => BH - (Math.min(value, top) / top) * BH;
  const barAxis = svg('g', { class: 'dm-axes', 'aria-hidden': 'true' });
  const threshold = svg('line', { class: 'dm-mark-line', x1: 0, y1: by(p1.representedThreshold), y2: by(p1.representedThreshold) });
  const barGroup = svg('g');
  bars.append(svg('title', { id: 'sp-bars-title', text: 'Norm of each of the 20 feature directions at the selected sparsity' }), barAxis, barGroup, threshold);

  function layoutBars() {
    BW = Math.round(Math.min(Math.max((stage.clientWidth || 636) - 36, 240), 600));
    bars.setAttribute('viewBox', `-30 -8 ${BW + 36} ${BH + 30}`);
    barAxis.replaceChildren();
    for (const tick of [0, 0.5, 1]) barAxis.append(svg('line', { x1: 0, x2: BW, y1: by(tick), y2: by(tick) }), svg('text', { x: -6, y: by(tick) + 4, 'text-anchor': 'end', text: String(tick) }));
    barAxis.append(svg('text', { x: 0, y: BH + 18, text: BW < 420 ? 'feature 0' : 'feature 0 (most important)' }), svg('text', { x: BW, y: BH + 18, 'text-anchor': 'end', text: 'feature 19' }));
    threshold.setAttribute('x2', String(BW));
  }
  const slider = el('input', { type: 'range', class: 'dm-range', id: 'sp-sparsity', min: 0, max: p1.summary.length - 1, step: 1, value: 0 });
  const barReadout = el('p', { class: 'dm-readout', id: 'sp-bar-readout' });
  slider.setAttribute('aria-describedby', 'sp-bar-readout');

  function drawBars() {
    const i = Number(slider.value);
    const summary = p1.summary[i];
    const step = BW / p1.n;
    barGroup.replaceChildren(
      ...p1.norms[i].map((norm, f) => {
        const h = BH - by(norm);
        const gap = BW < 420 ? 1 : 2;
        return svg('rect', { x: f * step + gap, y: by(norm), width: step - gap * 2, height: Math.max(h, 0.5), rx: Math.min(3, h / 2), class: norm > p1.representedThreshold ? 'sp-bar sp-bar--on' : 'sp-bar' });
      }),
    );
    barReadout.replaceChildren(
      el('span', {}, 'sparsity S ', el('b', { text: String(summary.sparsity) })),
      el('span', {}, 'features with norm above 0.5 ', el('b', { text: summary.represented.join(' / ') }), ' (seeds 0, 1, 2)'),
      el('span', {}, 'in superposition, mean ', el('b', { text: fmt(summary.inSuperpositionMean, 2) })),
    );
    slider.setAttribute('aria-valuetext', `S = ${summary.sparsity}; ${summary.represented.join(', ')} features represented across three seeds`);
  }
  slider.addEventListener('input', drawBars);

  stage.append(
    options,
    grids,
    el('p', { class: 'sp-axis-note dm-label', text: 'x: relative importance of feature 1 (log) · y: feature density 1 − S (log, dense at the bottom)' }),
    readout,
    el('h4', { class: 'dm-sub', text: `Sparsity sweep (n = ${p1.n} features, m = ${p1.m} dimensions)` }),
    el('div', { class: 'dm-scrub' }, el('label', { class: 'dm-label', for: 'sp-sparsity', text: 'Sparsity S' }), slider),
    bars,
    barReadout,
    el('p', { class: 'dm-note', text: 'Bars are the norm of each feature direction for seed 0, most important feature first; the dotted line is the 0.5 threshold used to count a feature as represented.' }),
  );
  stage.hidden = false;
  update();
  layoutBars();
  drawBars();
  let width = stage.clientWidth;
  new ResizeObserver(() => {
    if (stage.clientWidth === width || !stage.clientWidth) return;
    width = stage.clientWidth;
    layoutBars();
    drawBars();
  }).observe(stage);
  return {};
}

announce('superposition', mount);
