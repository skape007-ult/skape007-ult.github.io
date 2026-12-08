// Serial Typist, in the browser: type, and the same analysis as the repository's analyze.py runs on
// your key timings. Nothing typed here is stored or sent anywhere.
import { analyse, canonicalFinger, type Analysis, type Category, type KeyEvent } from './typist-analysis';
import { typedSnapshots, type KeyEvent as TextEvent } from './typist-text';
import { announce, el, fmt, pct, segmented } from './dom';
import type { DemoContext, DemoHandle } from './loader';

const ROWS = ['qwertyuiop', "asdfghjkl;'", 'zxcvbnm,./'];
const MAX_GAP_MS = 2000;
const PROMPT = 'the quick brown fox jumps over the lazy dog';
const CATEGORY: Record<Category, string> = { sameFinger: 'Same finger', sameHand: 'Same hand, different finger', crossHand: 'Other hand' };

const keyName = (event: KeyboardEvent): string | null => {
  if (event.key.length === 1) return event.key === ' ' ? 'space' : event.key;
  if (event.key === 'Backspace') return 'backspace';
  if (event.key === 'Enter') return 'enter';
  if (event.key === 'Shift') return 'shift';
  return null;
};
const ms = (value: number) => `${fmt(value)} ms`;

function mount(stage: HTMLElement, { reduced }: DemoContext): DemoHandle {
  let mode: 'type' | 'replay' = 'type';
  /** What the analysis is showing right now. */
  /** Everything typed under "Try it yourself" since the last reset. */
  let captured: KeyEvent[] = [];
  let events: KeyEvent[] = captured;
  let timers: number[] = [];
  let playing = false;

  // ---- input
  const box = el('textarea', { class: 'ty-input', id: 'ty-input', rows: 3, spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', placeholder: 'Start typing here…', 'aria-describedby': 'ty-privacy ty-prompt' });
  const reset = el('button', { type: 'button', class: 'btn', text: 'Reset' });
  const typePane = el(
    'div',
    { class: 'ty-pane' },
    el('p', { class: 'ty-prompt', id: 'ty-prompt' }, 'Type this sentence, or anything you like: ', el('b', { text: PROMPT })),
    el('label', { class: 'sr-only', for: 'ty-input', text: 'Typing area' }),
    box,
    el('div', { class: 'ty-actions' }, reset, el('p', { class: 'ty-privacy', id: 'ty-privacy', text: 'Runs in your browser only. Nothing you type is stored or sent anywhere. Needs a physical keyboard.' })),
  );
  const replayButton = el('button', { type: 'button', class: 'btn', text: 'Play again' });
  const replayNote = el('p', { class: 'ty-prompt', id: 'ty-replay-note' });
  const replayChars = el('span', { class: 'ty-typed__chars' });
  const replayScreen = el('p', { class: 'ty-typed__text ty-typed__text--own', 'aria-describedby': 'ty-replay-note' }, replayChars, el('span', { class: 'ty-caret', 'aria-hidden': 'true' }));
  const replayPane = el('div', { class: 'ty-pane', hidden: true }, replayNote, replayScreen, el('div', { class: 'ty-actions' }, replayButton));

  // ---- output
  const stats = el('div', { class: 'ty-stats', 'aria-live': 'off' });
  const board = el('div', { class: 'ty-board', 'aria-hidden': 'true' });
  const keys = new Map<string, HTMLElement>();
  ROWS.forEach((row, r) => {
    const line = el('div', { class: `ty-row ty-row--${r}` });
    for (const key of row) {
      const cap = el('span', { class: 'ty-key', text: key });
      keys.set(key, cap);
      line.append(cap);
    }
    board.append(line);
  });
  const space = el('span', { class: 'ty-key ty-key--space', text: 'space' });
  const back = el('span', { class: 'ty-key ty-key--wide', text: 'backspace' });
  keys.set('space', space);
  keys.set('backspace', back);
  board.append(el('div', { class: 'ty-row ty-row--3' }, space, back));
  const scale = el('p', { class: 'ty-scale dm-label' });
  const slowKeys = el('ol', { class: 'ty-list' });
  const bigramBody = el('tbody');
  const categoryBody = el('tbody');
  const errorLine = el('p', { class: 'dm-note' });
  const fingerNote = el('p', { class: 'ty-fingering' });
  const empty = el('p', { class: 'ty-empty', text: 'Type a few words to see your slowest keys, key pairs and typing speed.' });

  const table = (caption: string, head: string[], body: HTMLElement) =>
    el(
      'div',
      { class: 'dm-scroll' },
      el('table', { class: 'dm-table' }, el('caption', { text: caption }), el('thead', {}, el('tr', {}, ...head.map((h, i) => el('th', { scope: 'col', class: i ? 'num' : undefined, text: h })))), body),
    );
  const results = el(
    'div',
    { class: 'ty-results', hidden: true },
    stats,
    el('div', { class: 'ty-grid' }, el('div', {}, el('h4', { class: 'ty-h', text: 'Slowest keys' }), board, scale), el('div', {}, el('h4', { class: 'ty-h', text: 'Median wait before the key' }), slowKeys)),
    table('Slowest key pairs (median time between the two presses)', ['Pair', 'Fingers', 'Median', 'Count'], bigramBody),
    table('Key pairs by finger relationship', ['Relationship', 'Share', 'Median', 'Count'], categoryBody),
    errorLine,
  );

  const stat = (label: string, value: string, sub = '') => el('div', { class: 'ty-stat' }, el('span', { class: 'dm-label', text: label }), el('b', { text: value }), el('small', { text: sub }));
  const trio = (label: string, rows: [number, string][]) =>
    el('div', { class: 'ty-stat' }, el('span', { class: 'dm-label', text: label }), el('ul', { class: 'ty-trio' }, ...rows.map(([value, name]) => el('li', {}, el('b', { text: fmt(value) }), name))));

  function render() {
    const a: Analysis = analyse(events, (_: number, key: string) => canonicalFinger(key));
    const enough = a.presses >= 2;
    results.hidden = !enough;
    empty.hidden = enough || mode === 'replay';
    fingerNote.textContent = 'Assumes standard fingering. The full rig identifies the actual finger with a camera (84.8% per keystroke, 97% hand-level).';
    if (!enough) return paint(new Map());

    stats.replaceChildren(
      stat('Words per minute', fmt(a.wpm.burst, 1), 'burst: 60,000 ÷ (median interval × 5)'),
      trio('Other measures, wpm', [
        [a.wpm.raw, 'raw, by the clock'],
        [a.wpm.active, 'with pauses removed'],
        [a.wpm.peak, 'sprint: a quarter of presses came at least this fast'],
      ]),
      stat('Hand alternation', a.alternation === null ? '–' : pct(a.alternation, 0), 'letter pairs that switch hands'),
      stat('Median interval', ms(a.ikiMedianMs), `${fmt(a.presses)} key presses, held ${fmt(a.holdMedianMs)} ms`),
    );

    const timed = a.keys.filter((k) => k.medianMs > 0 && keys.has(k.key));
    paint(new Map(timed.map((k) => [k.key, k.medianMs])));
    const ranked = [...timed].sort((x, y) => y.medianMs - x.medianMs).slice(0, 6);
    slowKeys.replaceChildren(...ranked.map((k) => el('li', {}, el('kbd', { class: 'keycap', text: k.key }), el('span', { text: ms(k.medianMs) }), el('small', { text: `${k.presses}×` }))));

    const pairs = a.bigrams.slice(0, 8);
    bigramBody.replaceChildren(
      ...pairs.map((b) =>
        el('tr', {}, el('td', {}, el('kbd', { class: 'keycap', text: b.bigram }), b.slow ? ' slow' : ''), el('td', { class: 'num', text: b.category ? CATEGORY[b.category] : '–' }), el('td', { class: 'num', text: ms(b.medianMs) }), el('td', { class: 'num', text: String(b.count) })),
      ),
    );
    const known = a.categories.sameFinger.count + a.categories.sameHand.count + a.categories.crossHand.count;
    categoryBody.replaceChildren(
      ...(Object.keys(CATEGORY) as Category[]).map((name) => {
        const c = a.categories[name];
        return el('tr', {}, el('td', { text: CATEGORY[name] }), el('td', { class: 'num', text: known ? pct(c.count / known, 0) : '–' }), el('td', { class: 'num', text: c.count ? ms(c.medianMs) : '–' }), el('td', { class: 'num', text: String(c.count) }));
      }),
    );
    errorLine.textContent = a.errors.length
      ? `Corrections: ${a.errors.slice(0, 4).map((e) => `typed “${e.errorBigram}”${e.intended ? ` for “${e.intended}”` : ''} ×${e.count}`).join(', ')}.`
      : a.backspaces
        ? `${a.backspaces} corrections traced.`
        : '';
  }

  function paint(heat: Map<string, number>) {
    const values = [...heat.values()];
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    for (const [key, cap] of keys) {
      const value = heat.get(key);
      const level = value === undefined ? 0 : hi === lo ? 3 : 1 + Math.round(((value - lo) / (hi - lo)) * 4);
      cap.dataset.heat = String(level);
      cap.title = value === undefined ? '' : `${key}: ${ms(value)}`;
    }
    scale.textContent = values.length ? `Colour: median wait before the key, from ${ms(lo)} (faint) to ${ms(hi)} (bright)` : '';
  }

  const flash = (key: string) => {
    const cap = keys.get(key.length === 1 ? key.toLowerCase() : key);
    if (!cap || reduced) return;
    cap.classList.add('ty-key--down');
    window.setTimeout(() => cap.classList.remove('ty-key--down'), 130);
  };

  // ---- typing
  const held = new Set<string>();
  box.addEventListener('keydown', (event) => {
    if (event.isComposing || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    const key = keyName(event);
    if (!key) return;
    held.add(event.code);
    captured.push([performance.now(), 1, key]);
    flash(key);
    render();
  });
  box.addEventListener('keyup', (event) => {
    const key = keyName(event);
    if (!key || !held.delete(event.code)) return;
    captured.push([performance.now(), 0, key]);
    render();
  });
  reset.addEventListener('click', () => {
    captured = [];
    events = captured;
    box.value = '';
    render();
    box.focus();
  });

  // ---- replay of what the visitor just typed, at the speed they typed it
  let take: KeyEvent[] = [];
  let snapshots: string[] = [];
  const pressesIn = (list: KeyEvent[]) => list.reduce((n, e) => n + e[1], 0);
  function show(upTo: number) {
    events = take.slice(0, upTo);
    const shown = pressesIn(events);
    replayChars.textContent = shown ? snapshots[shown - 1] : '';
    render();
  }
  function stop() {
    timers.forEach(clearTimeout);
    timers = [];
    playing = false;
    replayButton.textContent = 'Play again';
  }
  function showAll() {
    stop();
    show(take.length);
  }
  function playBack() {
    stop();
    if (reduced || !take.length) return show(take.length);
    playing = true;
    replayButton.textContent = 'Skip to the end';
    show(0);
    // Real gaps between keys, except that a long idle stretch (away from the box) is cut to MAX_GAP_MS.
    let at = 0;
    take.forEach((event, i) => {
      if (i) at += Math.min(event[0] - take[i - 1][0], MAX_GAP_MS);
      const delay = at;
      timers.push(
        window.setTimeout(() => {
          if (event[1] === 1) flash(event[2]);
          show(i + 1);
          if (i === take.length - 1) stop();
        }, delay),
      );
    });
  }
  function openReplay() {
    take = captured.slice();
    snapshots = typedSnapshots(take as TextEvent[]).text;
    const presses = pressesIn(take);
    const has = presses >= 2;
    replayScreen.hidden = !has;
    replayButton.hidden = !has || reduced;
    replayNote.textContent = has
      ? `Your ${fmt(presses)} key presses over ${fmt((take[take.length - 1][0] - take[0][0]) / 1000, 1)} seconds${reduced ? ', as they stood when you stopped.' : ', played back at the speed you typed them. Backspace takes characters away again, and pauses longer than 2 seconds are shortened to 2.'}`
      : 'Nothing to replay yet. Type a few words under “Try it yourself”, then come back here.';
    playBack();
  }
  replayButton.addEventListener('click', () => (playing ? showAll() : playBack()));

  const modes = segmented(
    'ty-mode',
    'Source',
    [
      { value: 'type', label: 'Try it yourself' },
      { value: 'replay', label: 'Replay my typing' },
    ],
    mode,
    (value) => {
      stop();
      mode = value as typeof mode;
      typePane.hidden = mode !== 'type';
      replayPane.hidden = mode !== 'replay';
      if (mode === 'replay') return openReplay();
      events = captured;
      render();
    },
  );

  stage.append(el('div', { class: 'dm-controls' }, modes), typePane, replayPane, fingerNote, empty, results);
  render();
  return { pause: () => playing && showAll() };
}

announce('typist', mount);
