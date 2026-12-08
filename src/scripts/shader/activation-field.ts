/**
 * F4: the hero's activation field. One full-screen triangle, one fragment shader,
 * uniforms only. Renders at 0.6x CSS size (DPR clamped to 1.5), capped at 30 fps,
 * and stops completely when the hero is off screen or the tab is hidden.
 */
import { Mesh, Program, Renderer, Triangle } from 'ogl';
import fragment from './field.frag?raw';

export interface Field {
  pause(): void;
  resume(): void;
}

const vertex = /* glsl */ `#version 300 es
in vec2 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const SCALE = 0.6;
const MAX_DPR = 1.5;
const FRAME_MS = 1000 / 30;
const ROWS = 24;
const PERIOD = 12;
const PHASE = 0.6;

const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16) / 255,
  parseInt(hex.slice(3, 5), 16) / 255,
  parseInt(hex.slice(5, 7), 16) / 255,
];

export function mount(canvas: HTMLCanvasElement, hero: HTMLElement): Field | null {
  let renderer: Renderer;
  try {
    renderer = new Renderer({
      canvas,
      webgl: 2,
      dpr: SCALE * Math.min(devicePixelRatio || 1, MAX_DPR),
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
  } catch {
    return null;
  }
  const gl = renderer.gl;
  if (!gl || !renderer.isWebgl2) return null;

  const uniforms = {
    uRes: { value: [1, 1] },
    uGrid: { value: [48, ROWS] },
    uTime: { value: 0 },
    uProbe: { value: 0.5 },
    uDir: { value: 1 },
    uBg: { value: rgb('#0A0B0D') },
    uLine: { value: rgb('#232731') },
    uSurface: { value: rgb('#171A21') },
    uAccent: { value: rgb('#C8F560') },
    uNeg: { value: rgb('#6E8BFF') },
  };

  const mesh = new Mesh(gl, {
    geometry: new Triangle(gl),
    program: new Program(gl, { vertex, fragment, uniforms, depthTest: false, depthWrite: false }),
  });

  const resize = () => {
    const width = hero.clientWidth;
    const height = hero.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height);
    canvas.style.width = '';
    canvas.style.height = '';
    uniforms.uRes.value = [gl.drawingBufferWidth, gl.drawingBufferHeight];
    uniforms.uGrid.value = [Math.min(64, Math.max(12, Math.round((ROWS * width) / height))), ROWS];
  };
  resize();
  new ResizeObserver(resize).observe(hero);

  // On fine pointers the probe eases toward the cursor; otherwise it drifts.
  let pointer: number | null = null;
  if (matchMedia('(pointer: fine)').matches) {
    hero.addEventListener('pointermove', (event) => {
      pointer = event.clientX / hero.clientWidth;
    });
    hero.addEventListener('pointerleave', () => {
      pointer = null;
    });
  }

  let wanted = true;
  let inView = true;
  let raf = 0;
  let last = 0;
  let time = 0;
  let probe = 0.5 + 0.42 * Math.sin(PHASE);
  let dir = 1;
  let shown = false;

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const delta = now - last;
    if (delta < FRAME_MS - 1) return;
    last = now;
    time += Math.min(delta, 100) / 1000;

    const drift = 0.5 + 0.42 * Math.sin((time / PERIOD) * Math.PI * 2 + PHASE);
    const before = probe;
    probe += ((pointer ?? drift) - probe) * 0.08;
    const velocity = (probe - before) * uniforms.uGrid.value[0]!;
    dir += (Math.max(-1, Math.min(1, velocity * 6)) - dir) * 0.15;

    uniforms.uTime.value = time;
    uniforms.uProbe.value = probe;
    uniforms.uDir.value = dir;
    renderer.render({ scene: mesh });

    if (!shown) {
      shown = true;
      canvas.dataset.live = 'true';
    }
  };

  const sync = () => {
    const shouldRun = wanted && inView && !document.hidden;
    if (shouldRun && !raf) {
      last = performance.now() - FRAME_MS;
      raf = requestAnimationFrame(frame);
    } else if (!shouldRun && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  new IntersectionObserver(
    ([entry]) => {
      inView = (entry?.intersectionRatio ?? 0) >= 0.1;
      sync();
    },
    { threshold: [0, 0.1] },
  ).observe(hero);
  document.addEventListener('visibilitychange', sync);
  sync();

  return {
    pause() {
      wanted = false;
      shown = false;
      canvas.dataset.live = 'false';
      sync();
    },
    resume() {
      wanted = true;
      sync();
    },
  };
}
