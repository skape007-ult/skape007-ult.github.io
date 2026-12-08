/** F1: command palette. Native <dialog>, combobox + listbox, hand-written fuzzy match. */
import { copyEmail, openShortcuts, toggleVisuals } from './ui';

const dialog = document.getElementById('palette') as HTMLDialogElement | null;
const input = document.getElementById('palette-input') as HTMLInputElement | null;
const list = document.getElementById('palette-list');
const empty = document.getElementById('palette-empty');
const status = document.getElementById('palette-status');
const options = list ? Array.from(list.querySelectorAll<HTMLElement>('[role="option"]')) : [];

let shown: HTMLElement[] = [];
let active = -1;
let returnFocus: HTMLElement | null = null;

/** Subsequence match. Rewards consecutive characters and word starts; -1 means no match. */
function fuzzy(query: string, text: string): number {
  if (!query) return 0;
  const exact = text.indexOf(query);
  if (exact > -1) return 100 - exact - (text.length - query.length) * 0.1;
  // Try every position of the first character and keep the tightest alignment.
  let best = -1;
  for (let start = text.indexOf(query[0]!); start > -1; start = text.indexOf(query[0]!, start + 1)) {
    let score = 0;
    let from = start;
    let previous = -2;
    let matched = true;
    for (const char of query) {
      const at = text.indexOf(char, from);
      if (at === -1) {
        matched = false;
        break;
      }
      score += at === previous + 1 ? 6 : 1;
      if (at === 0 || text[at - 1] === ' ') score += previous === -2 ? 8 : 4;
      score -= Math.min(10, (at - from) * 0.4);
      previous = at;
      from = at + 1;
    }
    if (!matched) break;
    best = Math.max(best, score, 0);
  }
  return best;
}

function setActive(index: number, scroll = true): void {
  shown.forEach((option, i) => option.setAttribute('aria-selected', String(i === index)));
  active = index;
  const current = shown[index];
  if (current) {
    input?.setAttribute('aria-activedescendant', current.id);
    if (scroll) current.scrollIntoView({ block: 'nearest' });
  } else {
    input?.removeAttribute('aria-activedescendant');
  }
}

function filter(): void {
  if (!list || !input) return;
  const query = input.value.trim().toLowerCase();
  const scored = options
    .map((option, order) => {
      const label = fuzzy(query, (option.dataset.label ?? '').toLowerCase());
      const extra = fuzzy(query, (option.dataset.keywords ?? '').toLowerCase());
      return { option, order, score: Math.max(label, extra > -1 ? extra * 0.6 : -1) };
    })
    .filter((item) => item.score > -1)
    .sort((a, b) => b.score - a.score || a.order - b.order);

  for (const option of options) option.hidden = true;
  shown = scored.map((item) => item.option);
  for (const option of shown) {
    option.hidden = false;
    list.append(option);
  }
  if (empty) empty.hidden = shown.length > 0;
  list.hidden = shown.length === 0;
  if (status) status.textContent = shown.length === 1 ? '1 result' : `${shown.length} results`;
  setActive(shown.length ? 0 : -1);
}

function run(option: HTMLElement): void {
  const { href, action } = option.dataset;
  close();
  if (action === 'copy-email') void copyEmail();
  else if (action === 'toggle-visuals') toggleVisuals();
  else if (action === 'shortcuts') openShortcuts();
  else if (href) {
    if ('external' in option.dataset) {
      window.open(href, '_blank', 'noopener');
    } else if ('download' in option.dataset) {
      const link = document.createElement('a');
      link.href = href;
      link.download = '';
      document.body.append(link);
      link.click();
      link.remove();
    } else {
      location.assign(href);
    }
  }
}

export function open(): void {
  if (!dialog || !input || dialog.open) return;
  returnFocus = document.activeElement as HTMLElement | null;
  input.value = '';
  filter();
  dialog.showModal();
  input.focus();
}

export function close(): void {
  if (dialog?.open) dialog.close();
}

export function initPalette(): void {
  if (!dialog || !input || !list) return;

  document.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).closest('[data-palette-open]')) open();
  });

  input.addEventListener('input', filter);

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!shown.length) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((active + step + shown.length) % shown.length);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      if (shown.length) setActive(event.key === 'Home' ? 0 : shown.length - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const current = shown[active];
      if (current) run(current);
    }
  });

  list.addEventListener('click', (event) => {
    const option = (event.target as HTMLElement).closest<HTMLElement>('[role="option"]');
    if (option) run(option);
  });

  list.addEventListener('pointermove', (event) => {
    const option = (event.target as HTMLElement).closest<HTMLElement>('[role="option"]');
    const index = option ? shown.indexOf(option) : -1;
    if (index > -1 && index !== active) setActive(index, false);
  });

  dialog.addEventListener('close', () => {
    returnFocus?.focus();
    returnFocus = null;
  });
}
