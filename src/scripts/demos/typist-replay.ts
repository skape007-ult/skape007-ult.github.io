// Serial Typist replay: the text of the recorded session appears key by key, at the recorded
// times, in step with the hand-tracking video beside it. The video is the clock whenever it has
// loaded; the timings come straight from the session's key log and frame timestamps.
import session from '../../data/typist-session.json';
import { announce, el, fmt, segmented } from './dom';
import { typedSnapshots, type KeyEvent } from './typist-text';
import type { DemoContext, DemoHandle } from './loader';

const { times, text } = typedSnapshots(session.events as KeyEvent[]);
const { fps, startMs, stepsMs } = session.frames;
// Capture time of every video frame, in session milliseconds.
const frameMs = [startMs];
for (const step of stepsMs) frameMs.push(frameMs[frameMs.length - 1] + step);
const START = frameMs[0];
const END = frameMs[frameMs.length - 1];
const SPEEDS = ['0.5', '1', '2'];

/** Last index whose value is at or before `t` (-1 if none). */
function before(list: number[], t: number): number {
  let lo = -1;
  let hi = list.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (list[mid] <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
const videoTimeAt = (t: number) => Math.max(0, before(frameMs, t)) / fps;
function sessionTimeAt(videoSeconds: number): number {
  const at = Math.min(Math.max(videoSeconds * fps, 0), frameMs.length - 1);
  const k = Math.floor(at);
  const next = frameMs[Math.min(k + 1, frameMs.length - 1)];
  return frameMs[k] + (at - k) * (next - frameMs[k]);
}

function mount(stage: HTMLElement, { reduced }: DemoContext): DemoHandle {
  const root = stage.closest<HTMLElement>('[data-demo-kind]');
  const video = root?.querySelector<HTMLVideoElement>('video[data-replay-video]') ?? null;
  // Reduced motion: no playback, the finished text and a scrubber.
  let t = reduced ? END : START;
  let playing = false;
  let speed = 1;
  let raf = 0;
  let last = 0;
  let resumeOnReturn = !reduced;
  // True while our own video.play() has not settled; a pause pressed in that window must win.
  let starting = false;

  const typed = el('span', { class: 'ty-typed__chars' });
  const caret = el('span', { class: 'ty-caret', 'aria-hidden': 'true' });
  const screen = el('p', { class: 'ty-typed__text' }, typed, caret);
  const toggle = el('button', { type: 'button', class: 'btn dm-play', hidden: reduced, text: 'Play' });
  const slider = el('input', { type: 'range', class: 'dm-range', id: 'ty-replay-pos', min: 0, max: END - START, step: 10, 'aria-describedby': 'ty-replay-readout' });
  const readout = el('p', { class: 'dm-readout', id: 'ty-replay-readout' });
  const speeds = segmented(
    'ty-speed',
    'Speed',
    SPEEDS.map((value) => ({ value, label: `${value}×` })),
    '1',
    (value) => {
      speed = Number(value);
      if (video) video.playbackRate = speed;
    },
  );
  speeds.hidden = reduced;

  const videoReady = () => !!video && video.readyState >= 1;
  const videoRunning = () => !!video && !video.paused && !video.ended && video.readyState >= 2;

  function render() {
    const shown = before(times, t);
    typed.textContent = shown < 0 ? '' : text[shown];
    slider.value = String(Math.round(t - START));
    const seconds = `${fmt((t - START) / 1000, 1)} s of ${fmt((END - START) / 1000, 1)} s`;
    slider.setAttribute('aria-valuetext', seconds);
    readout.replaceChildren(el('span', {}, el('b', { text: seconds })), el('span', {}, el('b', { text: String(shown + 1) }), ` of ${times.length} key presses`));
    toggle.textContent = playing ? 'Pause' : 'Play';
  }

  function frame(now: number) {
    if (videoRunning()) t = sessionTimeAt(video!.currentTime);
    else if (playing && !videoReady()) {
      // No video to follow (not loaded, or blocked): keep time ourselves, looping like the video does.
      t += (now - last) * speed;
      if (t >= END) t = START;
    }
    last = now;
    render();
    raf = playing ? requestAnimationFrame(frame) : 0;
  }

  function play() {
    if (reduced || playing) return;
    playing = true;
    if (video) {
      video.playbackRate = speed;
      starting = true;
      void video
        .play()
        .catch(() => {})
        .finally(() => {
          starting = false;
          if (!playing) video.pause();
        });
    }
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function pause() {
    playing = false;
    cancelAnimationFrame(raf);
    video?.pause();
    render();
  }
  function seek(next: number) {
    t = Math.min(END, Math.max(START, next));
    if (videoReady()) video!.currentTime = videoTimeAt(t);
    render();
  }

  toggle.addEventListener('click', () => {
    resumeOnReturn = !playing;
    if (playing) pause();
    else play();
  });
  slider.addEventListener('input', () => seek(START + Number(slider.value)));
  if (video) {
    // The video's own controls stay usable: follow whatever they do.
    video.addEventListener('play', () => {
      if (reduced || playing) return;
      if (starting) return video.pause();
      playing = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    });
    video.addEventListener('pause', () => {
      if (!playing || video.ended) return;
      playing = false;
      cancelAnimationFrame(raf);
      render();
    });
    const follow = () => {
      if (playing && videoRunning()) return;
      t = sessionTimeAt(video.currentTime);
      render();
    };
    video.addEventListener('seeked', follow);
    video.addEventListener('timeupdate', follow);
    // Line the first frame up with the scrubber once the video can seek.
    const align = () => !playing && (video.currentTime = videoTimeAt(t));
    if (videoReady()) align();
    else video.addEventListener('loadedmetadata', align, { once: true });
  }

  stage.append(
    screen,
    el('div', { class: 'dm-scrub' }, el('label', { class: 'dm-label', for: 'ty-replay-pos', text: 'Position in the session' }), slider, toggle),
    readout,
    speeds,
  );
  render();
  return {
    pause: () => playing && pause(),
    resume: () => resumeOnReturn && play(),
  };
}

announce('replay', mount);
