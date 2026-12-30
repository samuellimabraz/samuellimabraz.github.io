/** IMAV 2023, following a rope on the floor. The numbers come from indoor/src/follow_line of the mission */
import { along, type FigureData, moving, pose, trail } from '~/lib/ink/figure';
import { during, INK, label, Pen, type Point, WASH } from '~/lib/ink/pen';
import { screen, screenHeight } from '~/lib/ink/screen';
import { drone, type Place, Space } from '~/lib/ink/space';

const HEIGHT = 0.7;
const HEADINGS = [-32, -16, 0, 16, 32];
const LENGTH = 5.4;

const rope = (x: number): Point => [x, 0.42 * Math.sin(x * 1.25) + 0.12 * Math.sin(x * 2.3 + 1)];
const slope = (x: number) => Math.atan2(rope(x + 0.01)[1] - rope(x - 0.01)[1], 0.02);

interface State {
  at: Point;
  heading: number;
  along: number;
}
/** the drone reacts a little late, so it is never exactly over the rope */
const mission = (step: number, t: number): State => {
  const x = 0.55 + ((step + t) / 4) * (LENGTH - 1.2);
  const aim = slope(x - 0.1);
  const [px, py] = rope(x);
  const off = 0.1 * Math.sin(x * 2.1 + 0.6);
  return { at: [px - Math.sin(aim) * off, py + Math.cos(aim) * off], heading: aim - 0.13 * Math.cos(x * 1.9), along: x };
};

export const ropeFigure = (): FigureData => {
  const pen = new Pen(44);
  const scene = new Space(pen, 16, 36, 98, [22, 184]);
  const local = new Space(pen, 16, 36, 98, [0, 0]);
  const states = along(4, 30, mission);
  const every = <T>(f: (s: State) => T) => states.map((l) => l.map(f));

  const line = scene.all(Array.from({ length: 70 }, (_, i): Place => [...rope((i / 69) * LENGTH), 0]));
  const path = scene.all(states.flat().map((s): Place => [...s.at, 0]));
  const lengths = path.reduce<number[]>((sum, p, i) => [...sum, i ? sum[i - 1]! + Math.hypot(p[0] - path[i - 1]![0], p[1] - path[i - 1]![1]) : 0], []);
  const flat = states.flat();
  const wide = HEIGHT * Math.tan((31.1 * Math.PI) / 180);
  const tall = wide * 0.75;
  const view = (heading: number) => {
    const h = (heading * Math.PI) / 180;
    const corners = ([[-tall, -wide], [tall, -wide], [tall, wide], [-tall, wide]] as const).map(([x, y]): Place => [x * Math.cos(h) - y * Math.sin(h), x * Math.sin(h) + y * Math.cos(h), -HEIGHT]);
    return local.view([0, 0, 0], corners, { opacity: 0.24 });
  };
  const nearest = (s: State) => HEADINGS.reduce((best, h) => (Math.abs(h - (s.heading * 180) / Math.PI) < Math.abs(best - (s.heading * 180) / Math.PI) ? h : best));

  const svg = [
    scene.floor([0, -1], [6, 1.5], 0.5),
    pen.line(line, { width: 8, shake: 0.2 }) + pen.line(line, { width: 5.6, color: WASH.target, shake: 0.2 }),
    trail('path', path.filter((_, i) => i % 2 === 0), WASH.path, 2),
    ...HEADINGS.map((h) => moving(`view${h + 90}`, view(h) + drone(pen, scene, { heading: h, size: 0.85, frame: '#e2a92f', accent: '#30383a' }))),
    pen.note([452, 296], line[58]!, 'rope on the floor', { bend: 0.14, from: [500, 280] }),
  ].join('');

  // the image is 640 by 480 in the mission and half of that here
  const W = 320;
  const H = 240;
  const k = W / (2 * wide);
  const inImage = (s: State, x: number): Point => {
    const [px, py] = rope(x);
    const [dx, dy] = [px - s.at[0], py - s.at[1]];
    const front = dx * Math.cos(s.heading) + dy * Math.sin(s.heading);
    const left = -dx * Math.sin(s.heading) + dy * Math.cos(s.heading);
    return [W / 2 - left * k, H / 2 - front * k];
  };
  const ropeSeen = (s: State) => Array.from({ length: 13 }, (_, i) => inImage(s, s.along - 0.48 + i * 0.08)).flat().map((n) => Math.round(n * 10) / 10);
  /** the line that joins the pieces inside the band, and where it crosses the middle */
  const fit = (s: State) => {
    const p = Array.from({ length: 81 }, (_, i) => inImage(s, s.along - 0.4 + i * 0.01)).filter(([, y]) => Math.abs(y - H / 2) <= 33);
    const my = p.reduce((sum, q) => sum + q[1], 0) / p.length;
    const mx = p.reduce((sum, q) => sum + q[0], 0) / p.length;
    const m = p.reduce((sum, q) => sum + (q[0] - mx) * (q[1] - my), 0) / p.reduce((sum, q) => sum + (q[1] - my) ** 2, 0);
    return { x: mx + m * (H / 2 - my), m };
  };
  const band: Point[] = [[10, H / 2 - 32.5], [W - 10, H / 2 - 32.5], [W - 10, H / 2 + 32.5], [10, H / 2 + 32.5]];
  const camera = screen(
    pen,
    'rope-camera',
    [W, H],
    [
      `<path data-track="rope" fill="none" stroke="${INK}" stroke-width="17"/><path data-track="rope" fill="none" stroke="${WASH.target}" stroke-width="13.5"/>`,
      during([2, 3, 4], `<path d="M0 0H${W}V${H}H0zM10 ${H / 2 - 32.5}V${H / 2 + 32.5}H${W - 10}V${H / 2 - 32.5}z" fill="#e4eced" fill-opacity=".72" fill-rule="evenodd"/>${pen.edges(band, { width: 1.8, over: 3 })}${label([16, H / 2 - 39], '600 × 130', { name: 'small' })}`),
      during([3, 4], `<path data-track="fit" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`),
      during(4, `<path data-track="off" stroke="${WASH.camera}" stroke-width="5"/><g data-track="center"><circle r="6" fill="#fff" stroke="${INK}" stroke-width="1.8"/></g><path data-track="arc" fill="none" stroke="${WASH.camera}" stroke-width="2.4"/>`),
    ].join(''),
    [
      { name: 'distance', track: 'distance' },
      { name: 'angle', track: 'angle' },
    ],
    { column: 84 },
  );
  const side = (value: number, text: string) => (Math.abs(value) < 0.5 ? `${text}, in the middle` : `${text} to the ${value > 0 ? 'right' : 'left'}`);

  return {
    panels: [
      { size: [648, 312], label: 'The drone follows a rope on the floor, a little late in each curve', svg },
      { size: [W, screenHeight(H, 2)], label: 'The image of the camera underneath, with the band that is read, the line fitted to the rope, its distance from the middle and its angle', svg: camera },
    ],
    tracks: {
      ...Object.fromEntries(HEADINGS.map((h) => [`view${h + 90}`, { kind: 'move', steps: every((s) => pose(scene.at([...s.at, HEIGHT]), 1, 0, nearest(s) === h ? 1 : 0)) }])),
      path: { kind: 'draw', steps: every((s) => Number((lengths[flat.indexOf(s)]! / lengths.at(-1)!).toFixed(3))) },
      rope: { kind: 'path', steps: every(ropeSeen) },
      fit: { kind: 'path', steps: every((s) => {
        const { x, m } = fit(s);
        return [x - m * 44, H / 2 - 44, x + m * 44, H / 2 + 44].map((n) => Math.round(n * 10) / 10);
      }) },
      off: { kind: 'path', steps: every((s) => [W / 2, H / 2, Math.round(fit(s).x * 10) / 10, H / 2]) },
      center: { kind: 'move', steps: every((s) => pose([fit(s).x, H / 2])) },
      arc: { kind: 'path', steps: every((s) => {
        const { x, m } = fit(s);
        const a = Math.atan(-m);
        return Array.from({ length: 6 }, (_, i) => [x + Math.sin((a * i) / 5) * 40, H / 2 - Math.cos((a * i) / 5) * 40]).flat().map((n) => Math.round(n * 10) / 10);
      }) },
      distance: { kind: 'text', steps: every((s) => {
        const cm = ((fit(s).x - W / 2) / k) * 100;
        return side(cm, `${Math.abs(cm).toFixed(0)} cm`);
      }) },
      angle: { kind: 'text', steps: every((s) => {
        const a = (Math.atan(-fit(s).m) * 180) / Math.PI;
        return side(a, `${Math.abs(a).toFixed(0)} degrees`);
      }) },
    },
    steps: [
      { title: 'Color.', text: 'Only the pixels with the color of the rope are kept.', seconds: 3.5 },
      { title: 'Band.', text: 'A strip in the middle of the image is enough to decide the next movement.', seconds: 3.5 },
      { title: 'Line.', text: 'The pieces found inside the strip are joined into one line.', seconds: 3.5 },
      { title: 'Two controllers.', text: 'The distance from the middle moves the drone sideways, and the angle turns it.', seconds: 4.5 },
    ],
    still: 3.3,
  };
};
