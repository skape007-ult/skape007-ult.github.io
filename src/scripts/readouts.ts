/**
 * F2: result readouts. The final value is already in the HTML; when a readout is
 * half visible it counts up once from zero. Skipped entirely under reduced motion.
 */
import { prefersReducedMotion } from './ui';

const DURATION = 900;
const NUMBER = /\d[\d,]*(?:\.\d+)?/g;

const easeOut = (t: number): number => 1 - Math.pow(1 - t, 4);

function countUp(el: HTMLElement): void {
  const final = el.textContent ?? '';
  const parts = Array.from(final.matchAll(NUMBER)).map((match) => {
    const raw = match[0];
    const decimals = raw.includes('.') ? (raw.split('.')[1] ?? '').length : 0;
    return { target: Number(raw.replace(/,/g, '')), decimals, grouped: raw.includes(',') };
  });
  if (!parts.length) return;

  const render = (progress: number): string => {
    let index = 0;
    return final.replace(NUMBER, () => {
      const part = parts[index++];
      if (!part) return '';
      const value = part.target * progress;
      return part.grouped
        ? Math.round(value).toLocaleString('en-US')
        : value.toFixed(part.decimals);
    });
  };

  const start = performance.now();
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / DURATION);
    el.textContent = t < 1 ? render(easeOut(t)) : final;
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function initReadouts(): void {
  const readouts = document.querySelectorAll<HTMLElement>('[data-readout]');
  if (!readouts.length || prefersReducedMotion() || !('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const readout = entry.target as HTMLElement;
        observer.unobserve(readout);
        readout.dataset.armed = 'done';
        const value = readout.querySelector<HTMLElement>('[data-readout-value]');
        if (value) countUp(value);
      }
    },
    { threshold: 0.5 },
  );

  readouts.forEach((readout) => {
    readout.dataset.armed = '';
    observer.observe(readout);
  });
}
