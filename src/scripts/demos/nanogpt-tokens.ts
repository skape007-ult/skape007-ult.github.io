// Tokenizer playground: one sentence, split by the old and the new tokenizer, against the real vocabularies.
import { announce, el, fmt } from './dom';
import { DEFAULT_SENTENCE, tokenizeNew, tokenizeOld } from './nanogpt-text';

interface Vocab {
  old: { words: string[] };
  new: { words: string[] };
}

function mount(stage: HTMLElement) {
  const input = el('textarea', { class: 'ty-input ng-input', id: 'ng-sentence', rows: 3, maxlength: 280, spellcheck: 'false' });
  input.value = DEFAULT_SENTENCE;
  const field = el('div', { class: 'ng-field' }, el('label', { class: 'dm-label', for: 'ng-sentence', text: 'Your sentence' }), input);

  const panel = (id: string, title: string, rule: string) => {
    const list = el('ol', { class: 'ng-tokens', 'aria-label': `${title}: tokens` });
    const count = el('p', { class: 'dm-readout', id: `ng-count-${id}`, 'aria-live': 'polite' });
    const node = el('section', { class: 'ng-panel', 'aria-labelledby': `ng-${id}-title` }, el('h4', { class: 'ty-h', id: `ng-${id}-title`, text: title }), el('p', { class: 'dm-note', text: rule }), list, count);
    return { node, list, count };
  };
  const before = panel('old', 'Old tokenizer (v1 and v2)', 'Splits on spaces only. Case and punctuation stay on the word.');
  const after = panel('new', 'New tokenizer (v3)', 'Lower-cases words and makes each punctuation mark its own token.');
  const panels = el('div', { class: 'ng-panels' }, before.node, after.node);
  const status = el('p', { class: 'dm-note', text: 'Loading the two vocabularies…' });
  stage.append(field, status, panels);

  let sets: { old: Set<string>; new: Set<string> } | undefined;
  const fill = (target: typeof before, tokens: string[], known: Set<string>) => {
    let unknown = 0;
    target.list.replaceChildren(
      ...tokens.map((token) => {
        const hit = known.has(token);
        if (!hit) unknown++;
        return el('li', { class: hit ? 'ng-tok' : 'ng-tok ng-tok--unk' }, token, ...(hit ? [] : [el('span', { class: 'dm-sr', text: ' (unknown)' })]));
      }),
    );
    target.count.replaceChildren(
      el('b', { text: `${unknown} of ${tokens.length}` }),
      ` tokens unknown${tokens.length ? ` (${fmt((unknown / tokens.length) * 100, 1)}%)` : ''}`,
    );
  };
  const render = () => {
    if (!sets) return;
    fill(before, tokenizeOld(input.value), sets.old);
    fill(after, tokenizeNew(input.value), sets.new);
  };
  input.addEventListener('input', render);

  fetch('/demos/nanogpt-vocab.json')
    .then((response) => response.json() as Promise<Vocab>)
    .then((vocab) => {
      sets = { old: new Set(vocab.old.words), new: new Set(vocab.new.words) };
      status.textContent = `A dashed outline marks a token that is not in that vocabulary (${fmt(vocab.old.words.length)} entries in the old one, ${fmt(vocab.new.words.length)} in the new one). The model sees it as <UNK>.`;
      stage.dataset.vocab = 'ready';
      render();
    })
    .catch(() => {
      status.textContent = 'The vocabularies could not be loaded.';
      stage.dataset.vocab = 'failed';
    });
}

announce('nanogpt-tokens', mount);
