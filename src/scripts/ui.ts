/** Small shared behaviours: toast, copy email, visuals preference, nav and section tracking. */

export const prefersReducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

const isMac = (): boolean => /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

let toastTimer = 0;

export function toast(message: string): void {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.dataset.show = 'true';
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el.dataset.show = 'false';
  }, 2000);
}

export function siteEmail(): string | undefined {
  return document.querySelector<HTMLElement>('[data-copy-email]')?.dataset.copyEmail;
}

export async function copyEmail(email = siteEmail()): Promise<void> {
  if (!email) return;
  try {
    await navigator.clipboard.writeText(email);
    toast('Email copied');
  } catch {
    // Fallback: select the visible address so the visitor can copy it.
    const target = document.querySelector<HTMLElement>('.footer__email a');
    if (!target) return;
    target.scrollIntoView({ block: 'center' });
    const selection = getSelection();
    selection?.removeAllRanges();
    const range = document.createRange();
    range.selectNodeContents(target);
    selection?.addRange(range);
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    toast(copied ? 'Email copied' : `Email selected. Press ${isMac() ? '⌘' : 'Ctrl+'}C to copy`);
  }
}

/* ---------------------------------------------------------------- visuals */

export type Visuals = 'on' | 'off';

export function getVisuals(): Visuals {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem('visuals');
  } catch {
    /* storage unavailable */
  }
  if (stored === 'on' || stored === 'off') return stored;
  return document.documentElement.dataset.visualsDefault === 'off' ? 'off' : 'on';
}

function reflectVisuals(state: Visuals): void {
  document.querySelectorAll<HTMLElement>('[data-visuals-toggle]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(state === 'on'));
    const label = btn.querySelector('[data-visuals-label]');
    if (label) label.textContent = state;
  });
}

export function toggleVisuals(): void {
  const next: Visuals = getVisuals() === 'on' ? 'off' : 'on';
  try {
    localStorage.setItem('visuals', next);
  } catch {
    /* storage unavailable */
  }
  reflectVisuals(next);
  document.dispatchEvent(new CustomEvent<Visuals>('visuals', { detail: next }));
  toast(`Visuals ${next}`);
}

/* ------------------------------------------------------------------ dialogs */

export function openShortcuts(): void {
  const dialog = document.getElementById('shortcuts') as HTMLDialogElement | null;
  if (dialog && !dialog.open) dialog.showModal();
}

function closeOnBackdrop(dialog: HTMLDialogElement): void {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
}

/* --------------------------------------------------------------------- init */

function initSectionTracking(): void {
  const sections = document.querySelectorAll<HTMLElement>('[data-section], [data-hero]');
  if (!sections.length || !('IntersectionObserver' in window)) return;
  // The hero has no id, so reaching it clears the active item.
  const setCurrent = (id: string) => {
    document.querySelectorAll<HTMLElement>('[data-index-link], [data-nav-section]').forEach((link) => {
      const match = (link.dataset.indexLink ?? link.dataset.navSection) === id;
      if (match) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) if (entry.isIntersecting) setCurrent(entry.target.id);
    },
    { rootMargin: '-25% 0px -65% 0px' },
  );
  sections.forEach((section) => observer.observe(section));
}

function initBio(): void {
  const root = document.querySelector<HTMLElement>('[data-bio-root]');
  if (!root) return;
  root.addEventListener('change', (event) => {
    const input = event.target as HTMLInputElement;
    if (input.name !== 'bio') return;
    const apply = () => {
      root.dataset.bio = input.value;
    };
    // Freeze the current state so the swap can run inside a view transition.
    if (!root.dataset.bio) root.dataset.bio = input.value === 'long' ? 'short' : 'long';
    if (!prefersReducedMotion() && 'startViewTransition' in document) {
      document.startViewTransition(apply);
    } else {
      apply();
    }
  });
}

function initDemo(): void {
  document.querySelectorAll<HTMLElement>('[data-demo]').forEach((demo) => {
    demo.querySelector('[data-demo-load]')?.addEventListener('click', () => {
      const { src, title } = demo.dataset;
      if (!src) return;
      const frame = document.createElement('iframe');
      frame.src = src;
      frame.title = title ?? 'Interactive demo';
      frame.loading = 'lazy';
      frame.setAttribute('allow', 'fullscreen');
      demo.replaceChildren(frame);
      frame.focus();
    });
  });
}

function initNavMenu(): void {
  const menu = document.querySelector<HTMLDetailsElement>('.nav__menu');
  if (!menu) return;
  menu.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).closest('a')) menu.open = false;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary')?.focus();
    }
  });
  document.addEventListener('click', (event) => {
    if (menu.open && !menu.contains(event.target as Node)) menu.open = false;
  });
}

export function initUi(): void {
  if (!isMac()) {
    document.querySelectorAll<HTMLElement>('[data-mod-key]').forEach((key) => {
      key.textContent = 'Ctrl';
    });
  }

  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const copy = target.closest<HTMLElement>('[data-copy-email]');
    if (copy) void copyEmail(copy.dataset.copyEmail);
    else if (target.closest('[data-visuals-toggle]')) toggleVisuals();
    else if (target.closest('[data-shortcuts-open]')) openShortcuts();
  });

  reflectVisuals(getVisuals());
  document.querySelectorAll<HTMLDialogElement>('dialog.sheet').forEach(closeOnBackdrop);
  initSectionTracking();
  initBio();
  initDemo();
  initNavMenu();
}
