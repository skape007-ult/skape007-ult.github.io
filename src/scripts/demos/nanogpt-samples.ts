// Sample browser: replies drawn from the v3 model ahead of time, shown as they were sampled.
import { announce, el, segmented } from './dom';
import type { DemoContext, DemoHandle } from './loader';

interface Samples {
  prompts: { you: string; character: string; message: string }[];
  temperatures: number[];
  seeds: number[];
  samples: { prompt: number; temperature: number; seed: number; text?: string; excluded?: boolean }[];
}

const name = (tag: string) => tag.charAt(0) + tag.slice(1).toLowerCase();
const CHARS_PER_SECOND = 40;

function mount(stage: HTMLElement, { reduced }: DemoContext): DemoHandle {
  const controls = el('div', { class: 'dm-controls' });
  const asked = el('p', { class: 'ng-line' });
  const speaker = el('b');
  const typed = el('span', { 'aria-hidden': 'true' });
  const spoken = el('span', { class: 'dm-sr' });
  const caret = el('span', { class: 'ty-caret', 'aria-hidden': 'true' });
  const answer = el('p', { class: 'ng-line ng-line--model' }, speaker, ' ', typed, caret, spoken);
  const replay = el('button', { type: 'button', class: 'btn dm-play', text: 'Replay', hidden: reduced });
  const chat = el('div', { class: 'ng-chat' }, el('p', { class: 'ng-badge', text: 'Unedited model output' }), asked, answer);
  const status = el('p', { class: 'dm-note', text: 'Loading the samples…' });
  stage.append(controls, chat, el('div', { class: 'ng-actions' }, replay), status);

  let data: Samples | undefined;
  let prompt = 0;
  let temperature = 0.8;
  let seed = 1;
  let text = '';
  let shown = 0;
  let last = 0;
  let frame = 0;
  let visible = true;

  const paint = () => {
    typed.textContent = text.slice(0, Math.floor(shown));
    caret.hidden = shown >= text.length;
  };
  const tick = (now: number) => {
    shown = Math.min(text.length, shown + ((now - last) / 1000) * CHARS_PER_SECOND);
    last = now;
    paint();
    frame = shown < text.length && visible ? requestAnimationFrame(tick) : 0;
  };
  const run = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    if (reduced) shown = text.length;
    paint();
    if (shown < text.length && visible) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };
  const show = () => {
    if (!data) return;
    const sample = data.samples.find((s) => s.prompt === prompt && s.temperature === temperature && s.seed === seed);
    const p = data.prompts[prompt]!;
    asked.replaceChildren(el('b', { text: `${name(p.you)}:` }), ` ${p.message}`);
    speaker.textContent = `${name(p.character)}:`;
    text = sample?.excluded ? '' : (sample?.text ?? '');
    const note = sample?.excluded
      ? 'This sample is not shown: it repeats 8 or more consecutive words from the training transcripts.'
      : text
        ? ''
        : 'The reply is empty: the model went straight to another speaker.';
    spoken.textContent = text || note;
    status.textContent = `${note}${note ? ' ' : ''}Temperature ${temperature}, seed ${seed}.`;
    shown = 0;
    run();
  };
  replay.addEventListener('click', () => {
    shown = 0;
    run();
  });

  fetch('/demos/nanogpt-samples.json')
    .then((response) => response.json() as Promise<Samples>)
    .then((loaded) => {
      data = loaded;
      controls.append(
        segmented(
          'ng-prompt',
          'Conversation',
          data.prompts.map((p, index) => ({ value: String(index), label: `${name(p.you)} to ${name(p.character)}` })),
          '0',
          (value) => ((prompt = Number(value)), show()),
        ),
        segmented(
          'ng-temp',
          'Temperature',
          data.temperatures.map((t) => ({ value: String(t), label: String(t) })),
          String(temperature),
          (value) => ((temperature = Number(value)), show()),
        ),
        segmented(
          'ng-seed',
          'Seed',
          data.seeds.map((s) => ({ value: String(s), label: String(s) })),
          String(seed),
          (value) => ((seed = Number(value)), show()),
        ),
      );
      stage.dataset.samples = 'ready';
      show();
    })
    .catch(() => {
      status.textContent = 'The samples could not be loaded.';
      stage.dataset.samples = 'failed';
    });

  return {
    pause() {
      visible = false;
      cancelAnimationFrame(frame);
      frame = 0;
    },
    resume() {
      visible = true;
      run();
    },
  };
}

announce('nanogpt-samples', mount);
