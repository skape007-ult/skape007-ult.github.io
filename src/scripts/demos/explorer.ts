// Shortcut explorer: real Corr2Cause test items with the hypothesis-only classifier's prediction.
// Nothing is computed here: every prediction is read from the extracted data file.
import data from '../../data/probe-explorer.json';
import { announce, el, fmt } from './dom';
import type { DemoHandle } from './loader';

const items = data.sample.items;
const verdict = (value: number) => (value === 1 ? 'valid' : 'not valid');

function mount(stage: HTMLElement): DemoHandle {
  let at = 0;
  let hidden = false;

  const count = el('p', { class: 'dm-label ex-count' });
  const premise = el('p', { class: 'ex-text' });
  const premiseBox = el('div', { class: 'ex-block' }, el('span', { class: 'dm-label', text: 'Premise' }), premise);
  const hypothesis = el('p', { class: 'ex-text' });
  const result = el('dl', { class: 'ex-result', 'aria-live': 'polite' });
  const toggle = el('input', { type: 'checkbox', id: 'ex-hide' });
  const prev = el('button', { type: 'button', class: 'btn', text: '← Previous' });
  const next = el('button', { type: 'button', class: 'btn', text: 'Next →' });
  const strip = el('div', { class: 'ex-strip', role: 'group', 'aria-label': 'All sampled items' });
  const marks = items.map((item, i) => {
    const hit = item.label === item.prediction;
    const mark = el('button', { type: 'button', class: hit ? 'ex-mark' : 'ex-mark ex-mark--miss', 'aria-label': `Item ${i + 1}: ${hit ? 'prediction matches the label' : 'prediction misses the label'}`, text: hit ? '' : '×' });
    mark.addEventListener('click', () => go(i));
    strip.append(mark);
    return mark;
  });

  function row(term: string, value: string, extra = '') {
    return [el('dt', { text: term }), el('dd', {}, el('b', { text: value }), extra)];
  }

  function draw() {
    const item = items[at];
    const hit = item.label === item.prediction;
    count.textContent = `Item ${at + 1} of ${items.length} · test item ${fmt(item.index + 1)} of ${fmt(data.test.n)}`;
    premiseBox.classList.toggle('ex-block--hidden', hidden);
    premise.textContent = hidden ? 'Hidden. The classifier below never sees the premise.' : item.premise;
    hypothesis.textContent = item.hypothesis;
    result.replaceChildren(
      ...row('Share of training items with this exact hypothesis that are valid', fmt(item.pTrain, 2)),
      ...row('Hypothesis-only prediction', verdict(item.prediction)),
      ...row('Gold label', verdict(item.label)),
      ...row('Outcome', hit ? '✓ match' : '× miss', hit ? ', without reading the premise' : ''),
    );
    result.classList.toggle('ex-result--miss', !hit);
    marks.forEach((mark, i) => mark.setAttribute('aria-current', String(i === at)));
    prev.disabled = at === 0;
    next.disabled = at === items.length - 1;
  }
  function go(to: number) {
    at = Math.min(Math.max(to, 0), items.length - 1);
    draw();
  }

  toggle.addEventListener('change', () => {
    hidden = toggle.checked;
    draw();
  });
  prev.addEventListener('click', () => go(at - 1));
  next.addEventListener('click', () => go(at + 1));
  stage.addEventListener('keydown', (event) => {
    if ((event.target as Element).matches('input')) return;
    if (event.key === 'ArrowLeft') go(at - 1);
    if (event.key === 'ArrowRight') go(at + 1);
  });

  stage.append(
    el('div', { class: 'ex-bar' }, count, el('label', { class: 'sp-check', for: 'ex-hide' }, toggle, ' Hide the premise')),
    premiseBox,
    el('div', { class: 'ex-block' }, el('span', { class: 'dm-label', text: 'Hypothesis' }), hypothesis),
    result,
    el('div', { class: 'ex-nav' }, prev, next),
    strip,
  );
  draw();
  return {};
}

announce('explorer', mount);
