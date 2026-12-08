/** F7: keyboard navigation. j/k through projects, g-sequences, ? for help, ⌘K or / for the palette. */
import { open as openPalette } from './palette';
import { openShortcuts, prefersReducedMotion } from './ui';

const GO: Record<string, string> = { r: '/#research', a: '/#about', h: '/' };

let awaitingGo = 0;

function typing(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  return el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
}

function go(path: string): void {
  const [pathname, hash] = path.split('#');
  if (location.pathname !== pathname) {
    location.assign(path);
    return;
  }
  const target = hash ? document.getElementById(hash) : document.body;
  const behavior = prefersReducedMotion() ? 'auto' : 'smooth';
  if (hash && target) {
    history.replaceState(null, '', `#${hash}`);
    target.scrollIntoView({ behavior, block: 'start' });
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  } else {
    history.replaceState(null, '', pathname);
    scrollTo({ top: 0, behavior });
  }
}

function stepProject(direction: 1 | -1): void {
  const study = document.querySelector<HTMLElement>('[data-case-study]');
  if (study) {
    const href = direction === 1 ? study.dataset.next : study.dataset.prev;
    if (href) location.assign(href);
    return;
  }
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-card] .tile__title a'));
  if (!links.length) return;
  const current = links.indexOf(document.activeElement as HTMLAnchorElement);
  const next = current === -1 ? (direction === 1 ? 0 : links.length - 1) : (current + direction + links.length) % links.length;
  const link = links[next];
  if (!link) return;
  link.focus({ preventScroll: true });
  link.closest('[data-card]')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
}

export function initKeys(): void {
  document.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();

    if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && key === 'k') {
      event.preventDefault();
      openPalette();
      return;
    }

    if (event.metaKey || event.ctrlKey || event.altKey || typing(event.target)) return;
    if (document.querySelector('dialog[open]')) return;

    if (awaitingGo) {
      clearTimeout(awaitingGo);
      awaitingGo = 0;
      if (key === 'c') {
        const cv = document.querySelector<HTMLAnchorElement>('a[href$=".pdf"]');
        if (cv) {
          event.preventDefault();
          location.assign(cv.href);
        }
        return;
      }
      const path = GO[key];
      if (path) {
        event.preventDefault();
        go(path);
        return;
      }
    }

    if (event.key === '?') {
      event.preventDefault();
      openShortcuts();
    } else if (event.key === '/') {
      event.preventDefault();
      openPalette();
    } else if (event.key === '~') {
      event.preventDefault();
      void import('./terminal').then((terminal) => terminal.open());
    } else if (key === 'j' || key === 'k') {
      event.preventDefault();
      stepProject(key === 'j' ? 1 : -1);
    } else if (key === 'g') {
      awaitingGo = window.setTimeout(() => {
        awaitingGo = 0;
      }, 1200);
    }
  });
}
