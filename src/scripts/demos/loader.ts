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
      stage.hidden = false;
      const handle = mount(stage, { reduced }) ?? {};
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

  // A demo marked data-demo-reduced="mount" has its own still presentation and mounts as usual.
  if (reduced && root.dataset.demoReduced !== 'mount') {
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

// Videos have no source in the markup, so no browser can fetch them early. The source is attached
// when the video nears the viewport; it then plays only while visible, and never on its own for
// visitors who prefer reduced motion (the controls stay available).
for (const video of document.querySelectorAll<HTMLVideoElement>('video[data-lazy-video]')) {
  let attached = false;
  const attach = () => {
    if (attached) return;
    attached = true;
    for (const source of video.querySelectorAll<HTMLSourceElement>('source[data-src]')) source.src = source.dataset.src!;
    video.load();
  };
  new IntersectionObserver(
    ([entry]) => {
      // A video with data-lazy-video="manual" is played and paused by its own demo.
      const manual = video.dataset.lazyVideo === 'manual';
      if (entry.isIntersecting) {
        attach();
        if (!reduced && !manual) void video.play().catch(() => {});
      } else if (attached && !manual) video.pause();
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
    // The tip is fixed to the viewport: centred over the mark, kept on screen, below it if there is no room above.
    const width = tip.offsetWidth;
    const left = Math.min(Math.max(8, box.left + box.width / 2 - width / 2), document.documentElement.clientWidth - width - 8);
    const above = box.top - tip.offsetHeight - 10;
    tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(above < 8 ? box.bottom + 10 : above)}px)`;
  };
  const hide = () => (tip.hidden = true);
  for (const mark of document.querySelectorAll('[data-tip]')) {
    mark.addEventListener('pointerenter', () => show(mark));
    mark.addEventListener('pointerleave', hide);
    mark.addEventListener('focus', () => show(mark));
    mark.addEventListener('blur', hide);
  }
  addEventListener('keydown', (event) => event.key === 'Escape' && hide());
  addEventListener('scroll', hide, { passive: true });
}
