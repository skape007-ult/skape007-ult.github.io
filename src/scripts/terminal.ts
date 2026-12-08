/** F12: terminal easter egg. Loaded on demand when "~" is pressed; Esc exits. */

interface TerminalData {
  name: string;
  about: string;
  location: string;
  cv: string;
  email: string;
  research: { slug: string; title: string; status: string }[];
}

const HELP = [
  'help          list commands',
  'ls research   list research projects',
  'cat about     short bio',
  'open cv       open the CV',
  'whoami        who is asking',
  'clear         clear the screen',
  'exit          close the terminal (or press Esc)',
];

let dialog: HTMLDialogElement | null = null;

function build(data: TerminalData): HTMLDialogElement {
  const el = document.createElement('dialog');
  el.className = 'sheet term';
  el.setAttribute('aria-label', 'Terminal');
  el.innerHTML = `
    <div class="term__bar" aria-hidden="true"><span>~</span><span>esc to exit</span></div>
    <div class="term__log" role="log" aria-live="polite"></div>
    <form class="term__line">
      <label for="term-input" aria-hidden="true">$</label>
      <input id="term-input" class="term__input" aria-label="Terminal command" autocomplete="off" autocapitalize="off" spellcheck="false" />
    </form>`;
  const log = el.querySelector<HTMLElement>('.term__log')!;
  const form = el.querySelector<HTMLFormElement>('form')!;
  const input = el.querySelector<HTMLInputElement>('input')!;

  const print = (lines: string | string[], kind = 'out') => {
    for (const line of [lines].flat()) {
      const row = document.createElement('p');
      row.className = `term__${kind}`;
      row.textContent = line;
      log.append(row);
    }
    log.scrollTop = log.scrollHeight;
  };

  const run = (raw: string) => {
    const command = raw.trim().toLowerCase().replace(/\s+/g, ' ');
    print(`$ ${raw.trim()}`, 'cmd');
    if (!command) return;
    if (command === 'help') print(HELP);
    else if (command === 'ls research' || command === 'ls') {
      print(data.research.map((p) => `${p.slug.padEnd(22)} ${p.status.padEnd(12)} ${p.title}`));
    } else if (command === 'cat about') print([data.about, `${data.location} · ${data.email}`]);
    else if (command === 'whoami') print(`guest, visiting ${data.name.toLowerCase()}`);
    else if (command === 'open cv') {
      print(`opening ${data.cv}`);
      location.assign(data.cv);
    } else if (command.startsWith('open ')) {
      const project = data.research.find((p) => p.slug === command.slice(5));
      if (project) location.assign(`/research/${project.slug}/`);
      else print(`open: no such project: ${command.slice(5)}`);
    } else if (command === 'clear') log.replaceChildren();
    else if (command === 'exit') el.close();
    else print(`command not found: ${command}. Try "help".`);
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    run(input.value);
    input.value = '';
  });
  el.addEventListener('click', (event) => {
    if (event.target === el) el.close();
    else input.focus();
  });

  print([`${data.name.toLowerCase()} · type "help"`]);
  document.body.append(el);
  return el;
}

export function open(): void {
  if (!dialog) {
    const source = document.getElementById('terminal-data')?.textContent;
    if (!source) return;
    dialog = build(JSON.parse(source) as TerminalData);
  }
  if (!dialog.open) dialog.showModal();
  dialog.querySelector<HTMLInputElement>('input')?.focus();
}
