// Mounts each demo when it scrolls into view and pauses it when it leaves.
// With reduced motion the static fallback stays until the visitor asks for the demo.
export interface DemoHandle {
  pause?: () => void;
  resume?: () => void;
}
export interface DemoContext {
  reduced: boolean;
}
type Mount = (stage: HTMLElement, context: DemoContext) => DemoHandle | void;

// Each demo module sits in an inert <template> inside its frame. Moving that script into the
// document is what loads it, so nothing is fetched until the demo is needed, and the page's
// other scripts are untouched. A loaded module announces itself with a `demo:ready` event.
function load(root: HTMLElement, kind: string): Promise<Mount> {
  return new Promise((resolve, reject) => {
    const template = root.querySelector<HTMLTemplateElement>('template[data-demo-module]');
    const script = template?.content.querySelector('script');
    if (!script) return reject(new Error(`no module for ${kind}`));
    const onReady = (event: Event) => {
      const detail = (event as CustomEvent<{ kind: string; mount: Mount }>).detail;
      if (detail.kind !== kind) return;
      document.removeEventListener('demo:ready', onReady);
      resolve(detail.mount);
    };
    document.addEventListener('demo:ready', onReady);
    const live = document.createElement('script');
    for (const { name, value } of script.attributes) live.setAttribute(name, value);
    live.textContent = script.textContent;
    live.addEventListener('error', () => reject(new Error(`failed to load ${kind}`)));
    document.head.append(live);
  });
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

for (const root of document.querySelectorAll<HTMLElement>('[data-demo-kind]')) {
  const kind = root.dataset.demoKind!;
  const stage = root.querySelector<HTMLElement>('[data-demo-stage]');
  const fallback = root.querySelector<HTMLElement>('[data-demo-fallback]');
  const button = root.querySelector<HTMLButtonElement>('[data-demo-load]');
  if (!stage) continue;

  let started = false;
  const start = async () => {
    if (started) return;
    started = true;
    try {
      const mount = await load(root, kind);
      const handle = mount(stage, { reduced }) ?? {};
      stage.hidden = false;
      if (fallback) fallback.hidden = true;
      root.dataset.demoState = 'live';
      // Off-screen demos stop any timers or playback.
      new IntersectionObserver(([entry]) => (entry.isIntersecting ? handle.resume?.() : handle.pause?.())).observe(root);
      if (button && document.activeElement === button) stage.querySelector<HTMLElement>('button, input, select, textarea, [tabindex]')?.focus();
    } catch {
      started = false;
      root.dataset.demoState = 'static';
    }
  };

  if (reduced) {
    root.dataset.demoState = 'static';
    if (button) {
      button.hidden = false;
      button.addEventListener('click', start);
    }
    continue;
  }
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void start();
    },
    { rootMargin: '200px 0px' },
  );
  observer.observe(root);
}

// Videos load nothing until they are near the viewport, play only while visible and never autoplay
// for visitors who prefer reduced motion (the controls stay available).
for (const video of document.querySelectorAll<HTMLVideoElement>('video[data-lazy-video]')) {
  if (reduced) continue;
  new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) void video.play().catch(() => {});
      else video.pause();
    },
    { threshold: 0.35 },
  ).observe(video);
}

// Hover and focus read-outs for server-rendered chart marks: <g data-tip="value|label">.
const tip = document.querySelector<HTMLElement>('[data-chart-tip]');
if (tip) {
  const show = (mark: Element) => {
    const [value, label] = (mark.getAttribute('data-tip') ?? '').split('|');
    tip.replaceChildren();
    const strong = document.createElement('strong');
    strong.textContent = value;
    const span = document.createElement('span');
    span.textContent = label ?? '';
    tip.append(strong, span);
    const box = mark.getBoundingClientRect();
    tip.hidden = false;
    const width = tip.offsetWidth;
    const left = Math.min(Math.max(8, box.left + box.width / 2 - width / 2), innerWidth - width - 8);
    tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(box.top + scrollY - tip.offsetHeight - 10)}px)`;
  };
  const hide = () => (tip.hidden = true);
  for (const mark of document.querySelectorAll('[data-tip]')) {
    mark.addEventListener('pointerenter', () => show(mark));
    mark.addEventListener('pointerleave', hide);
    mark.addEventListener('focus', () => show(mark));
    mark.addEventListener('blur', hide);
  }
  addEventListener('keydown', (event) => event.key === 'Escape' && hide());
}
