/** moves and zooms the class diagram of CafeDL. The buttons above it go to one package */
import { calm } from './preferences';

type Box = [x: number, y: number, w: number, h: number];
const root = document.querySelector<HTMLElement>('#classes')!;
const [width, height] = JSON.parse(root.dataset.size!) as [number, number];
const packages = JSON.parse(root.dataset.packages!) as { box: Box; says: string }[];
const map = root.querySelector<HTMLElement>('.map')!;
const plane = root.querySelector<HTMLElement>('.plane')!;
const says = root.querySelector('.says')!;
const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-package]')];
const START = says.textContent!;
/** below this the names of the methods cannot be read */
const READABLE = 0.74;
const CLOSEST = 1.6;

let [x, y, scale] = [0, 0, 1];
let chosen = -1;

const whole = () => Math.min(map.clientWidth / width, map.clientHeight / height);
/** keeps the diagram inside the frame, or in the middle when it is smaller */
const inside = (at: number, size: number, frame: number) => (size <= frame ? (frame - size) / 2 : Math.min(0, Math.max(frame - size, at)));

const show = (smooth = false) => {
  x = inside(x, width * scale, map.clientWidth);
  y = inside(y, height * scale, map.clientHeight);
  plane.style.transition = smooth && !calm.matches ? 'transform 0.6s cubic-bezier(0.3, 0, 0.2, 1)' : 'none';
  plane.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  plane.style.setProperty('--name', `${Math.max(13, Math.min(23, map.clientWidth * 0.026)) / whole()}px`);
  root.classList.toggle('is-close', scale > whole() * 1.5);
};

const zoom = (by: number, at: [number, number] = [map.clientWidth / 2, map.clientHeight / 2], smooth = true) => {
  const next = Math.min(CLOSEST, Math.max(whole(), scale * by));
  x = at[0] - ((at[0] - x) * next) / scale;
  y = at[1] - ((at[1] - y) * next) / scale;
  scale = next;
  show(smooth);
};

const go = (index: number, smooth = true) => {
  chosen = index;
  buttons.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.package) === index)));
  const pack = packages[index];
  says.textContent = pack?.says ?? START;
  if (pack) {
    const [left, top, w, h] = pack.box;
    const space = 14;
    const fit = Math.min((map.clientWidth - space * 2) / w, (map.clientHeight - space * 2) / h);
    scale = Math.min(1.25, Math.max(READABLE, fit));
    // a package larger than the frame starts at its top left corner
    x = w * scale < map.clientWidth ? (map.clientWidth - w * scale) / 2 - left * scale : space - left * scale;
    y = h * scale < map.clientHeight ? (map.clientHeight - h * scale) / 2 - top * scale : space - top * scale;
  } else scale = whole();
  show(smooth);
};

buttons.forEach((b) => b.addEventListener('click', () => go(Number(b.dataset.package))));
root.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach((b) => b.addEventListener('click', () => zoom(Number(b.dataset.zoom))));

// one finger or the mouse moves it, two fingers zoom
const fingers = new Map<number, [number, number]>();
let moved = 0;
map.addEventListener('pointerdown', (e) => {
  if ((e.target as Element).closest('button') || e.button > 0) return;
  if (!fingers.size) moved = 0;
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  map.setPointerCapture(e.pointerId);
});
map.addEventListener('pointermove', (e) => {
  const before = fingers.get(e.pointerId);
  if (!before) return;
  const now: [number, number] = [e.clientX, e.clientY];
  const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
  if (other) {
    const frame = map.getBoundingClientRect();
    const apart = (p: [number, number]) => Math.hypot(p[0] - other[0], p[1] - other[1]) || 1;
    zoom(apart(now) / apart(before), [(now[0] + other[0]) / 2 - frame.left, (now[1] + other[1]) / 2 - frame.top], false);
    moved = 99;
  } else {
    x += now[0] - before[0];
    y += now[1] - before[1];
    moved += Math.hypot(now[0] - before[0], now[1] - before[1]);
    show();
  }
  fingers.set(e.pointerId, now);
});
const lift = (e: PointerEvent) => {
  if (!fingers.delete(e.pointerId) || moved > 6 || e.type === 'pointercancel' || root.classList.contains('is-close')) return;
  // a click on the whole diagram opens the package below it
  const frame = map.getBoundingClientRect();
  const [px, py] = [(e.clientX - frame.left - x) / scale, (e.clientY - frame.top - y) / scale];
  const index = packages.findIndex(({ box: [left, top, w, h] }) => px > left && px < left + w && py > top && py < top + h);
  if (index >= 0) go(index);
};
map.addEventListener('pointerup', lift);
map.addEventListener('pointercancel', lift);
// the wheel alone scrolls the page. With Ctrl, or a pinch on a trackpad, it zooms
map.addEventListener(
  'wheel',
  (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    const frame = map.getBoundingClientRect();
    zoom(Math.exp(-e.deltaY * 0.004), [e.clientX - frame.left, e.clientY - frame.top], false);
  },
  { passive: false },
);
map.tabIndex = 0;
map.setAttribute('role', 'group');
map.setAttribute('aria-label', 'Class diagram. The arrow keys move it, and plus and minus zoom');
map.addEventListener('keydown', (e) => {
  const step = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] }[e.key];
  if (step) {
    x += step[0]!;
    y += step[1]!;
    show(true);
  } else if (e.key === '+' || e.key === '=') zoom(1.35);
  else if (e.key === '-') zoom(0.74);
  else return;
  e.preventDefault();
});

root.classList.add('is-ready');
new ResizeObserver(() => go(chosen, false)).observe(map);
