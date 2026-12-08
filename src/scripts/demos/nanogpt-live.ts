// "Try it": the v3 model running in this browser. The weights are fetched only on request.
import { announce, el, fmt, segmented } from './dom';
import type { DemoContext } from './loader';
import type { Reply, Request } from './nanogpt-worker';

const name = (tag: string) =>
  tag
    .slice(1, -1)
    .split('_')
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(' ');

function mount(stage: HTMLElement, { reduced }: DemoContext) {
  const megabytes = stage.closest('.dm')?.querySelector<HTMLElement>('[data-model-mb]')?.dataset.modelMb ?? '';
  const load = el('button', { type: 'button', class: 'btn btn--primary', id: 'ng-load', text: `Load the model (${megabytes} MB)` });
  const status = el('p', { class: 'dm-note', id: 'ng-status', role: 'status', text: 'Nothing is downloaded until you press the button.' });
  const progress = el('progress', { class: 'ng-progress', max: 1, value: 0, hidden: true, 'aria-label': 'Download progress' });
  const form = el('form', { class: 'ng-form', hidden: true });
  const output = el('div', { class: 'ng-chat', hidden: true });
  stage.append(el('div', { class: 'ng-actions' }, load), progress, form, output, status);

  let worker: Worker | undefined;
  let temperature = 0.8;
  const send = (request: Request) => worker?.postMessage(request);

  const build = (speakers: string[]) => {
    const select = (id: string, label: string, selected: string) => {
      const node = el('select', { class: 'ty-input ng-select', id });
      for (const speaker of speakers) node.append(el('option', { value: speaker, text: name(speaker), selected: speaker === selected }));
      return { node, field: el('div', { class: 'ng-field' }, el('label', { class: 'dm-label', for: id, text: label }), node) };
    };
    const you = select('ng-you', 'You speak as', '<JIM>');
    const character = select('ng-character', 'The model replies as', '<DWIGHT>');
    const message = el('input', { class: 'ty-input', id: 'ng-message', type: 'text', maxlength: 200, autocomplete: 'off', value: 'Dwight, where is my stapler?' });
    const go = el('button', { type: 'submit', class: 'btn btn--primary', text: 'Generate a reply' });
    form.append(
      el('div', { class: 'ng-row' }, you.field, character.field),
      el('div', { class: 'ng-field' }, el('label', { class: 'dm-label', for: 'ng-message', text: 'Your line' }), message),
      segmented(
        'ng-live-temp',
        'Temperature',
        ['0.5', '0.8', '1.1'].map((value) => ({ value, label: value })),
        '0.8',
        (value) => (temperature = Number(value)),
      ),
      el('div', { class: 'ng-actions' }, go),
    );
    const asked = el('p', { class: 'ng-line' });
    const speaker = el('b');
    const text = el('span', { id: 'ng-reply' });
    output.append(el('p', { class: 'ng-badge', text: 'Live output from the 8-bit copy' }), asked, el('p', { class: 'ng-line ng-line--model', 'aria-live': 'polite' }, speaker, ' ', text));

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (go.disabled || !message.value.trim()) return;
      if (you.node.value === character.node.value) {
        status.textContent = 'Pick two different speakers.';
        return;
      }
      go.disabled = true;
      output.hidden = false;
      asked.replaceChildren(el('b', { text: `${name(you.node.value)}:` }), ` ${message.value.trim()}`);
      speaker.textContent = `${name(character.node.value)}:`;
      text.textContent = '';
      status.textContent = 'Generating…';
      send({ type: 'generate', you: you.node.value, character: character.node.value, message: message.value, temperature });
    });

    return (reply: Reply) => {
      // With reduced motion the reply appears once, complete, instead of word by word.
      if (reply.type === 'text' && !reduced) text.textContent = reply.text;
      if (reply.type !== 'done') return;
      text.textContent = reply.text || '(empty reply: the model went straight to another speaker)';
      const notes = [`${reply.tokens} tokens in ${fmt(reply.ms / 1000, 1)} s.`];
      if (reply.unknown.length) notes.push(`Not in the vocabulary, so sent as <UNK>: ${reply.unknown.join(', ')}.`);
      if (reply.cut) notes.push('Your line was too long and was cut to fit the context.');
      if (reply.blocked) notes.push(`The copy filter refused ${reply.blocked} candidate ${reply.blocked === 1 ? 'word' : 'words'}.`);
      status.textContent = notes.join(' ');
      go.disabled = false;
    };
  };

  load.addEventListener('click', () => {
    if (worker) return;
    load.disabled = true;
    progress.hidden = false;
    status.textContent = 'Downloading the weights…';
    worker = new Worker(new URL('./nanogpt-worker.ts', import.meta.url), { type: 'module' });
    let onReply: ((reply: Reply) => void) | undefined;
    const failed = (message: string) => {
      status.textContent = `The model could not be loaded (${message}).`;
      progress.hidden = true;
      load.disabled = false;
      worker?.terminate();
      worker = undefined;
      stage.dataset.model = 'failed';
    };
    worker.addEventListener('error', () => failed('the worker did not start'));
    worker.addEventListener('message', (event: MessageEvent<Reply>) => {
      const reply = event.data;
      if (reply.type === 'progress') {
        progress.value = reply.loaded / reply.total;
        status.textContent = `Downloading the weights: ${fmt(reply.loaded / 1e6, 1)} of ${fmt(reply.total / 1e6, 1)} MB`;
      } else if (reply.type === 'ready') {
        progress.hidden = true;
        load.hidden = true;
        form.hidden = false;
        status.textContent = 'The model is loaded and runs on your device. Nothing you type leaves this page.';
        onReply = build(reply.speakers);
        stage.dataset.model = 'ready';
        form.querySelector<HTMLElement>('input[type="text"]')?.focus();
      } else if (reply.type === 'error') {
        if (onReply) status.textContent = `Generation failed (${reply.message}).`;
        else failed(reply.message);
      } else onReply?.(reply);
    });
    send({ type: 'load' });
  });
}

announce('nanogpt-live', mount);
