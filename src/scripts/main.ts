import { initKeys } from './keys';
import { initPalette } from './palette';
import { initReadouts } from './readouts';
import { initSpotlight } from './spotlight';
import { getVisuals, initUi, prefersReducedMotion, type Visuals } from './ui';
import type { Field } from './shader/activation-field';

initUi();
initPalette();
initKeys();
initReadouts();
initSpotlight();

/* F4: the hero shader is optional. It loads after everything else, only on capable devices. */

interface NavigatorHints {
  connection?: { saveData?: boolean };
  deviceMemory?: number;
}

function canRunField(): boolean {
  const hints = navigator as Navigator & NavigatorHints;
  return (
    getVisuals() === 'on' &&
    !prefersReducedMotion() &&
    !hints.connection?.saveData &&
    'WebGL2RenderingContext' in window &&
    !(navigator.hardwareConcurrency <= 4) &&
    !((hints.deviceMemory ?? 8) <= 4)
  );
}

const hero = document.querySelector<HTMLElement>('[data-hero]');
const canvas = hero?.querySelector<HTMLCanvasElement>('[data-field]');
let field: Field | null = null;
let loading = false;

function startField(): void {
  if (!hero || !canvas || !canRunField()) return;
  if (field) {
    field.resume();
    return;
  }
  if (loading) return;
  loading = true;
  void import('./shader/activation-field')
    .then(({ mount }) => {
      field = mount(canvas, hero);
      if (field && !canRunField()) field.pause();
    })
    .catch(() => {
      /* the poster stays in place */
    });
}

if (hero && canvas) {
  const idle = () => {
    if ('requestIdleCallback' in window) requestIdleCallback(startField, { timeout: 2000 });
    else setTimeout(startField, 200);
  };
  if (document.readyState === 'complete') idle();
  else addEventListener('load', idle, { once: true });

  document.addEventListener('visuals', (event) => {
    if ((event as CustomEvent<Visuals>).detail === 'on') startField();
    else field?.pause();
  });
}
