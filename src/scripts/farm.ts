/**
 * The video of the farm. Each file has the picture on its top half and what the computer sees on its bottom half, so both
 * sides are always the same instant. The pointer, a finger or the arrow keys move the border between them.
 */
import { calm } from './preferences';
import { isOn, onChange } from './player';

const WIDTH = 1280;
const HEIGHT = 720;
/** which part of the picture stays when the screen is narrow, from 0 (left) to 1 (right) */
const FOCUS = 0.62;
/** a machine that draws fewer pictures than this in a second gets fewer pixels and the smaller files */
const SLOW = 20;

const root = document.querySelector<HTMLElement>('#farm')!;
const canvas = root.querySelector('canvas')!;
const context = canvas.getContext('2d')!;
const range = root.querySelector('input')!;
const divider = root.querySelector<HTMLElement>('.divider')!;
const select = root.querySelector('select')!;
const views = [...select.options].map((o) => o.value);
const files = JSON.parse(root.dataset.files!) as Record<string, { w: number; av1: boolean }[]>;

const video = document.createElement('video');
video.muted = true;
video.playsInline = true;
video.preload = 'auto';
video.setAttribute('playsinline', '');
video.setAttribute('aria-hidden', 'true');
video.tabIndex = -1;
// WebKit does not move a video that is outside the page, so it stays here as one invisible pixel
root.prepend(video);
const still = new Image();
/** only after it has arrived whole, because Safari refuses to draw a picture that was cut short */
let stillReady = false;

// the menu may have been used, or kept by the browser, before this file arrived
let view = select.value;
let border = Number(range.value) / 100;
let visible = false;
/** the visitor chose a view, so it repeats in place of going to the next one */
let chosen = view !== views[0];
let frame = 0;
let slow = false;
/** pictures drawn since a moment, to know how fast this machine is */
let drawn = 0;
let since = 0;

const density = () => (slow ? 1 : Math.min(2, devicePixelRatio || 1));

const paint = () => {
  const w = Math.round(canvas.clientWidth * density());
  const h = Math.round(canvas.clientHeight * density());
  if (!w || !h) return;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const source = video.readyState > 1 && video.dataset.view === view ? video : stillReady ? still : null;
  if (!source) return;
  const scale = Math.max(w / WIDTH, h / HEIGHT);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (WIDTH - sw) * FOCUS;
  const sy = (HEIGHT - sh) / 2;
  // the still and the files of the video come in more than one size
  const ratio = (source === still ? still.naturalWidth : video.videoWidth) / WIDTH;
  const cut = Math.round(border * w);
  // the still only knows the first view, so the others show the plain picture until their video arrives
  const lower = source === video || view === views[0] ? HEIGHT : 0;
  context.imageSmoothingQuality = 'high';
  if (cut > 0) context.drawImage(source, sx * ratio, sy * ratio, (cut / scale) * ratio, sh * ratio, 0, 0, cut, h);
  if (cut < w) context.drawImage(source, (sx + cut / scale) * ratio, (sy + lower) * ratio, ((w - cut) / scale) * ratio, sh * ratio, cut, 0, w - cut, h);
  divider.style.left = `${border * 100}%`;
};

/** two seconds in a row below the limit, so one short wait does not count. The files change with the next view */
const watch = (now: number) => {
  if (slow || video.readyState < 3 || video.seeking) return void (since = 0);
  if (!since) {
    since = now;
    drawn = 0;
    return;
  }
  drawn++;
  if (now - since < 2000) return;
  slow = (drawn * 1000) / (now - since) < SLOW;
  since = 0;
};

const loop = (now: number) => {
  frame = 0;
  watch(now);
  paint();
  if (visible && isOn() && !document.hidden) frame = requestAnimationFrame(loop);
};

const load = () => {
  if (video.dataset.view === view) return;
  video.dataset.view = view;
  // the smallest file that still looks sharp in this space
  const needed = slow ? 0 : Math.max(canvas.clientWidth, (canvas.clientHeight * WIDTH) / HEIGHT) * density() * 0.8;
  const sizes = [...files[view]!].sort((a, b) => a.w - b.w);
  const { w, av1 } = sizes.find((s) => s.w >= needed) ?? sizes.at(-1)!;
  const clip = document.createElement('source');
  const light = document.createElement('source');
  light.src = `/media/clips/farm-${view}-${w}.av1.mp4`;
  light.type = 'video/mp4; codecs="av01.0.08M.08"';
  clip.src = `/media/clips/farm-${view}-${w}.mp4`;
  clip.type = 'video/mp4';
  video.replaceChildren(...(av1 ? [light, clip] : [clip]));
  video.load();
};

const run = () => {
  if (visible && isOn() && !document.hidden) {
    load();
    video.play().catch(() => {});
    if (!frame) frame = requestAnimationFrame(loop);
  } else {
    video.pause();
    since = 0;
    paint();
  }
};

video.addEventListener('ended', () => {
  if (!chosen) {
    view = views[(views.indexOf(view) + 1) % views.length]!;
    select.value = view;
  }
  if (video.dataset.view === view) video.currentTime = 0;
  run();
});
// as in the player, Safari may start it again by itself after a pause
video.addEventListener('play', () => {
  if (!visible || !isOn() || document.hidden) video.pause();
});
// a paused visitor who changes the view still has to see it
video.addEventListener('loadeddata', paint);
video.addEventListener('seeked', paint);

select.addEventListener('change', () => {
  view = select.value;
  chosen = true;
  load();
  run();
});

const moveTo = (x: number) => {
  border = Math.max(0, Math.min(1, x));
  range.value = String(Math.round(border * 100));
  if (!frame) paint();
};
range.addEventListener('input', () => moveTo(Number(range.value) / 100));
root.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || (e.target as Element).closest('.farm-controls')) return;
  const r = canvas.getBoundingClientRect();
  moveTo((e.clientX - r.left) / r.width);
});

still.addEventListener('load', () => {
  stillReady = true;
  paint();
});
still.src = root.dataset.still!;
onChange(run);
document.addEventListener('visibilitychange', run);
new IntersectionObserver(
  (entries) => {
    visible = entries[entries.length - 1].intersectionRatio > 0.3;
    run();
  },
  { threshold: [0, 0.3, 0.6] },
).observe(root);
new ResizeObserver(paint).observe(canvas);
if (calm.matches) paint();
