/**
 * The markers beside the competitions. Each one is drawn with a camera model, turns towards the pointer, and shows the
 * detection and the angle that come back from its four corners. A thin line joins them and follows the scroll.
 */
import { CODES, CORNERS, FOCAL, SIZE, poseFromCorners, project, type Pixel, type Vec } from '~/lib/aruco/pose';
import { calm } from './preferences';

interface Marker {
  button: HTMLButtonElement;
  canvas: HTMLCanvasElement;
  label: HTMLElement;
  id: number;
  yaw: number;
  pitch: number;
  /** how visible the detection is, from 0 to 1 */
  seen: number;
  target: { yaw: number; pitch: number; seen: number };
  held: boolean;
  timer: number;
}

const GREEN = '#39e07a';
const RED = '#ff4d3d';
const BLUE = '#58b0ff';

const course = document.querySelector<HTMLElement>('#course')!;
const line = course.querySelector<SVGPathElement>('.all')!;
const done = course.querySelector<SVGPathElement>('.done')!;
const markers: Marker[] = [...course.querySelectorAll<HTMLButtonElement>('.marker')].map((button) => ({
  button,
  canvas: button.querySelector('canvas')!,
  label: button.querySelector('span')!,
  id: Number(button.dataset.marker),
  yaw: 0,
  pitch: 0,
  seen: 0,
  target: { yaw: 0, pitch: 0, seen: 0 },
  held: false,
  timer: 0,
}));

const paint = (m: Marker) => {
  const width = m.canvas.clientWidth;
  if (!width) return;
  const density = Math.min(2, devicePixelRatio || 1);
  const pixels = Math.round(width * density);
  if (m.canvas.width !== pixels) m.canvas.width = m.canvas.height = pixels;
  const c = m.canvas.getContext('2d')!;
  c.setTransform(density, 0, 0, density, 0, 0);
  c.clearRect(0, 0, width, width);

  const point = (x: number, y: number) => project(x, y, m.yaw, m.pitch, width);
  const outline = (points: Pixel[]) => {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  };
  const cell = SIZE / 6;
  const square = (column: number, row: number, side: number, color: string) => {
    const x = -SIZE / 2 + column * cell;
    const y = SIZE / 2 - row * cell;
    const s = side * cell;
    outline([point(x, y), point(x + s, y), point(x + s, y - s), point(x, y - s)]);
    c.fillStyle = color;
    c.fill();
  };
  square(-0.9, -0.9, 7.8, '#fff');
  square(0, 0, 6, '#101812');
  // the cells are a little larger than they should be, so no thin line appears between them
  [...CODES[m.id]!].forEach((bit, i) => {
    if (bit === '1') square((i % 6) - 0.02, Math.floor(i / 6) - 0.02, 1.04, '#fff');
  });
  if (m.seen < 0.02) return;

  const corners = CORNERS.map(([x, y]) => point(x, y));
  const pose = poseFromCorners(corners, width);
  c.globalAlpha = Math.min(1, m.seen);
  c.lineJoin = c.lineCap = 'round';
  outline(corners);
  c.lineWidth = 2.5;
  c.strokeStyle = GREEN;
  c.stroke();
  c.fillStyle = RED;
  c.fillRect(corners[0]![0] - 4, corners[0]![1] - 4, 8, 8);

  const toImage = (v: Vec): Pixel => [width / 2 + (FOCAL * width * v[0]) / v[2], width / 2 + (FOCAL * width * v[1]) / v[2]];
  const axis = SIZE * 0.62 * m.seen;
  const towardsCamera = pose.z[2] > 0 ? -1 : 1;
  const draw = (direction: Vec, color: string, sign = 1) => {
    const end = pose.position.map((p, i) => p + direction[i]! * axis * sign) as Vec;
    c.beginPath();
    c.moveTo(...toImage(pose.position));
    c.lineTo(...toImage(end));
    c.lineWidth = 4;
    c.strokeStyle = color;
    c.stroke();
  };
  draw(pose.z, BLUE, towardsCamera);
  draw(pose.y, GREEN);
  draw(pose.x, RED);
  c.globalAlpha = 1;
  m.label.textContent = `id ${m.id}, turned ${Math.round(pose.tilt)}°`;
};

/** the marker closest to the middle of the screen is the one that the drone would be reading */
let active = -1;
let frame = 0;
const step = () => {
  frame = 0;
  let moving = false;
  markers.forEach((m, i) => {
    const on = i === active;
    if (!m.held) m.target = { yaw: on ? (i % 2 ? -0.5 : 0.5) : 0, pitch: on ? 0.34 : 0, seen: on ? 1 : 0 };
    m.button.classList.toggle('is-seen', on || m.held);
    let change = 0;
    for (const key of ['yaw', 'pitch', 'seen'] as const) {
      const gap = m.target[key] - m[key];
      change += Math.abs(gap);
      m[key] += gap * (calm.matches ? 1 : 0.16);
    }
    if (change <= 0.004) return;
    paint(m);
    moving = true;
  });
  if (moving) move();
};
const move = () => {
  frame ||= requestAnimationFrame(step);
};

for (const m of markers) {
  const hold = (yaw: number, pitch: number) => {
    m.held = true;
    m.target = { yaw, pitch, seen: 1 };
    move();
  };
  const release = () => {
    m.held = false;
    move();
  };
  m.button.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = m.button.getBoundingClientRect();
    hold(((e.clientX - r.left) / r.width - 0.5) * 1.9, ((e.clientY - r.top) / r.height - 0.5) * -1.7);
  });
  m.button.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && release());
  m.button.addEventListener('focus', () => m.button.matches(':focus-visible') && hold(-0.6, 0.4));
  m.button.addEventListener('blur', release);
  // on a touch screen, each touch turns the marker to the other side. With the keyboard, Enter does the same
  let mouse = false;
  m.button.addEventListener('pointerdown', (e) => (mouse = e.pointerType === 'mouse'));
  m.button.addEventListener('click', (e) => {
    // Safari calls every click a mouse click, so the type comes from the press. The keyboard has no press, and its detail is 0
    if (mouse && e.detail) return;
    hold(m.target.yaw > 0 ? -0.7 : 0.7, 0.4);
    clearTimeout(m.timer);
    if (e.detail) m.timer = window.setTimeout(release, 4000);
  });
}

let length = 0;
let first = 0;
let last = 0;
const layLine = () => {
  const box = course.getBoundingClientRect();
  if (!box.height) return;
  const points = markers.map((m): Pixel => {
    const r = m.button.getBoundingClientRect();
    return [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2];
  });
  const bend = Math.min(34, box.width * 0.03);
  let path = `M${points[0]}`;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1]!;
    const [bx, by] = points[i]!;
    const reach = (by - ay) * 0.45;
    const side = i % 2 ? bend : -bend;
    path += `C${ax + side} ${ay + reach} ${bx - side} ${by - reach} ${bx} ${by}`;
  }
  line.setAttribute('d', path);
  done.setAttribute('d', path);
  length = done.getTotalLength();
  done.style.strokeDasharray = String(length);
  first = points[0]![1];
  last = points.at(-1)![1];
};

const follow = () => {
  const box = course.getBoundingClientRect();
  const middle = innerHeight * 0.52;
  const share = Math.max(0, Math.min(1, (middle - box.top - first) / (last - first)));
  done.style.strokeDashoffset = String(length * (1 - share));
  let nearest = -1;
  if (box.top < innerHeight * 0.7 && box.bottom > innerHeight * 0.3) {
    const gaps = markers.map((m) => {
      const r = m.button.getBoundingClientRect();
      return Math.abs(r.top + r.height / 2 - middle);
    });
    nearest = gaps.indexOf(Math.min(...gaps));
  }
  if (nearest !== active) {
    active = nearest;
    move();
  }
};

let queued = false;
addEventListener(
  'scroll',
  () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      follow();
    });
  },
  { passive: true },
);
new ResizeObserver(() => {
  layLine();
  markers.forEach(paint);
  follow();
}).observe(course);
