/** CBR 2025, the path through the maze. The walls come from the plan in the rules and the path from maze/maze/waypoint_map.py */
import { type FigureData, mix, moving, pose, trail } from '~/lib/ink/figure';
import { INK, label, Pen, type Point, WASH } from '~/lib/ink/pen';
import { drone, type Place, Space } from '~/lib/ink/space';

const TOP = 1.5;
const HIGH = 1.2;
const LOW = 0.4;
const LOW_COLOR = '#2c6a9c';
const HIGH_COLOR = '#c25a08';
type Way = 'low' | 'high' | 'any';

/** the middle of each point, in the order of the path */
const POINTS: Point[] = [[0, 1], [0, 0], [1, 0], [1, 1], [2, 1], [2, 0], [3, 0], [3, 1], [4, 1], [4, 0], [5, 0], [5, 1]].map(([x, y]) => [x! + 0.5, y! + 0.5]);
/** how each point leads to the next one */
const WAYS: Way[] = ['low', 'any', 'any', 'any', 'low', 'high', 'low', 'high', 'any', 'low', 'any'];
const levels = POINTS.map((_, i) => {
  for (let k = i - 1; k >= 0; k--) if (WAYS[k] !== 'any') return WAYS[k] === 'low' ? LOW : HIGH;
  return HIGH;
});

interface Moment {
  at: Place;
  point: number;
  chapter: number;
  says: string;
}

const fly = (tick = 0.1): Moment[] => {
  const out: Moment[] = [];
  let at: Place = [-1, 1.5, 0.55];
  let point = 0;
  const go = (to: Place, speed: number, chapter: number, says: string) => {
    const length = Math.hypot(to[0] - at[0], to[1] - at[1], to[2] - at[2]);
    if (length < 0.01) return;
    const count = Math.max(1, Math.round(length / speed / tick));
    const from = at;
    for (let i = 1; i <= count; i++) out.push({ at: [0, 1, 2].map((k) => mix(from[k]!, to[k]!, i / count)) as Place, point, chapter, says });
    at = to;
  };
  const wait = (seconds: number, chapter: number, says: string) => {
    for (let i = 0; i < seconds / tick; i++) out.push({ at, point, chapter, says });
  };
  go([-1, 1.5, HIGH], 0.7, 0, 'taking off');
  go([...POINTS[0]!, HIGH], 0.9, 0, 'entering at 1.2 m');
  point = 1;
  POINTS.forEach((p, i) => {
    const slow = i === 0;
    const now = levels[i]!;
    const other = now === HIGH ? LOW : HIGH;
    const look = slow ? 1 : 0;
    wait(slow ? 0.9 : 0.1, look || Math.min(3, i > 1 ? 3 : 2), 'four photos for QR codes');
    go([...p, other], slow ? 0.6 : 2.6, look || (i > 1 ? 3 : 2), 'the other height');
    wait(slow ? 0.9 : 0.1, look || (i > 1 ? 3 : 2), 'four photos for QR codes');
    const next = POINTS[i + 1];
    if (!next) return;
    const way = WAYS[i]!;
    const height = levels[i + 1]!;
    const chapter = i === 0 ? 2 : i === 1 ? 2 : 3;
    go([...p, height], i < 2 ? 0.7 : 2.6, chapter, way === 'any' ? 'no wall ahead' : `the window is ${way}`);
    go([...next, height], i < 2 ? 0.7 : 1.5, chapter, way === 'any' ? 'no wall ahead' : `through the ${way} window`);
    point = i + 2;
  });
  go([...POINTS[11]!, HIGH], 1.5, 4, 'going up to leave');
  go([5.5, 2.9, HIGH], 0.9, 4, 'going out to land');
  wait(0.8, 4, 'going out to land');
  return out;
};

export const mazeFigure = (): FigureData => {
  const pen = new Pen(19);
  const scene = new Space(pen, 17, 40, 82, [122, 236]);
  const moments = fly();
  const steps = [0, 1, 2, 3, 4].map((c) => moments.filter((m) => m.chapter === c));
  const every = <T>(f: (m: Moment) => T) => steps.map((l) => l.map(f));

  /** a wall between two places of the floor, with a window at one height */
  const wall = (a: Point, b: Point, way?: Way, seen = 0.62) => {
    const on = (t: number, z: number): Place => [mix(a[0], b[0], t), mix(a[1], b[1], t), z];
    const face = scene.all([on(0, 0), on(1, 0), on(1, TOP), on(0, TOP)]);
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let inside = '';
    if (way && way !== 'any') {
      const z = way === 'low' ? LOW : 1.1;
      const [t0, t1] = [0.5 - 0.31 / length, 0.5 + 0.31 / length];
      const hole = scene.all([on(t0, z - 0.27), on(t1, z - 0.27), on(t1, z + 0.27), on(t0, z + 0.27)]);
      inside = pen.fill(hole, '#fff', 0.92) + pen.wash(hole, way === 'low' ? LOW_COLOR : HIGH_COLOR, 0.42) + pen.edges(hole, { width: 2, color: way === 'low' ? LOW_COLOR : HIGH_COLOR });
    }
    return pen.fill(face, '#fff', seen) + pen.wash(face, WASH.wood, 0.34) + pen.edges(face, { width: 1.6 }) + inside;
  };
  const way = (i: number, a: Point, b: Point) => wall(a, b, WAYS[i]);

  const heights: Place[] = [[-1, 1.5, HIGH]];
  POINTS.forEach((p, i) => {
    heights.push([...p, i ? levels[i]! : HIGH]);
    const next = levels[i + 1];
    if (next !== undefined && next !== levels[i]) heights.push([...p, next]);
  });
  heights.push([...POINTS[11]!, HIGH], [5.5, 2.75, HIGH]);
  const path = scene.all(heights);
  const lengths = path.reduce<number[]>((sum, p, i) => [...sum, i ? sum[i - 1]! + Math.hypot(p[0] - path[i - 1]![0], p[1] - path[i - 1]![1]) : 0], []);
  const total = lengths.at(-1)!;
  /** part of the path already flown, from the point where the drone is */
  const flown = (m: Moment) => {
    if (m.chapter === 0) return m.at[0] <= -0.99 ? 0 : ((m.at[0] + 1) / 1.5) * (lengths[1]! / total);
    if (m.chapter === 4 && m.at[1] > 1.51) return mix(lengths.at(-2)!, total, Math.min(1, (m.at[1] - 1.5) / 1.25)) / total;
    const here = POINTS[m.point - 1]!;
    const next = POINTS[m.point];
    const start = heights.findLastIndex((h) => h[0] === here[0] && h[1] === here[1] && (m.point < 12 || h[2] === levels[11]));
    const f = next ? Math.hypot(m.at[0] - here[0], m.at[1] - here[1]) / Math.hypot(next[0] - here[0], next[1] - here[1]) : 0;
    const from = lengths[f > 0 ? start : heights.findIndex((h) => h[0] === here[0] && h[1] === here[1])]!;
    return mix(from, lengths[Math.min(lengths.length - 1, start + 1)]!, f) / total;
  };
  const dot = (p: Point, z: number, n: number) => {
    const [x, y] = scene.at([...p, z]);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8.5" fill="#fff" stroke="${INK}" stroke-width="1.4"/>${label([x, y + 4.5], String(n), { anchor: 'middle', name: 'small' })}`;
  };
  const [w0, w1] = [scene.at([0, -0.28, 0]), scene.at([6, -0.28, 0])];
  const [d0, d1] = [scene.at([6.25, 0, 0]), scene.at([6.25, 2, 0])];

  const svg = [
    scene.floor([-2, 0], [6, 3]),
    scene.box([-1.5, 0, 0], [1.5, 2, 0.4], { width: 1.3 }),
    label(scene.at([-1.42, 0.12, 0.4]), 'takeoff'),
    // the far walls first
    wall([0, 2], [1, 2]) + wall([1, 2], [2, 2]) + wall([2, 2], [3, 2]) + wall([3, 2], [4, 2]) + wall([4, 2], [5, 2]) + wall([5, 2], [6, 2], 'high'),
    wall([0, 1], [0, 2], 'high'),
    wall([1, 1], [1, 2]) + wall([3, 1], [3, 2]) + way(7, [4, 1], [4, 2]) + wall([5, 1], [5, 2]) + wall([6, 1], [6, 2]),
    way(0, [0, 1], [1, 1]) + way(4, [2, 1], [3, 1]) + way(6, [3, 1], [4, 1]),
    wall([0, 0], [0, 1]) + wall([2, 0], [2, 1]) + way(5, [3, 0], [3, 1]) + wall([4, 0], [4, 1]) + way(9, [5, 0], [5, 1]) + wall([6, 0], [6, 1]),
    // the near wall is left out, to see inside, and only its base is drawn
    scene.lines([[[0, 0, 0], [6, 0, 0]]], { width: 2, over: 3 }),
    `<path d="${path.map((p, i) => `${i ? 'L' : 'M'}${p.map((n) => n.toFixed(1)).join(' ')}`).join('')}" fill="none" stroke="${WASH.path}" stroke-opacity=".5" stroke-width="1.6" stroke-dasharray="4 5"/>`,
    trail('path', path, WASH.path, 3),
    ...POINTS.map((p, i) => dot(p, levels[i]!, i + 1)),
    moving('drone', drone(pen, scene, { heading: 0, size: 0.62, accent: '#aeb8b0', frame: '#f4f5f2', shell: '#cfd6cf' })),
    pen.measure(w0, w1, '6 m', { gap: 18 }),
    pen.measure(d0, d1, '2 m', { gap: 22 }),
  ].join('');

  // the height along the path
  const W = 320;
  const H = 168;
  const x = (i: number) => 58 + i * 22.4;
  const y = (z: number) => 142 - z * 86;
  const profile: Point[] = [];
  POINTS.forEach((_, i) => {
    profile.push([x(i), y(levels[i]!)]);
    const next = levels[i + 1];
    if (next !== undefined) profile.push([x(i) + 11, y(levels[i]!)], [x(i) + 11, y(next)]);
  });
  const chart = [
    `<g transform="translate(4 6) scale(.975)">`,
    label([0, 14], 'height at each point'),
    `<path d="M50 ${y(HIGH)}H${W - 8}M50 ${y(LOW)}H${W - 8}" stroke="${INK}" stroke-opacity=".22" stroke-dasharray="3 4"/>`,
    pen.lines([[[50, 28], [50, y(0)]], [[50, y(0)], [W - 4, y(0)]]], { width: 1.7, over: 3 }),
    label([44, y(HIGH) + 5], '1.2 m', { anchor: 'end', color: HIGH_COLOR }),
    label([44, y(LOW) + 5], '40 cm', { anchor: 'end', color: LOW_COLOR }),
    pen.line(profile, { width: 2.6, color: WASH.path, shake: 0.2 }),
    ...POINTS.map((_, i) => label([x(i), y(0) + 18], String(i + 1), { anchor: 'middle', name: 'small' })),
    moving('now', `<circle r="6.5" fill="${WASH.drone}" stroke="${INK}" stroke-width="1.6"/>`),
    label([0, H + 26], 'point'),
    label([70, H + 26], '', { track: 'point', name: 'value' }),
    label([0, H + 51], 'does'),
    label([70, H + 51], '', { track: 'says', name: 'value' }),
    '</g>',
  ].join('');

  return {
    panels: [
      { size: [656, 346], label: 'The maze with its front wall removed, the windows between the rooms and the path through the twelve points', svg },
      { size: [W, H + 66], label: 'The height of the drone at each of the twelve points', svg: chart },
    ],
    tracks: {
      drone: { kind: 'move', steps: every((m) => pose(scene.at(m.at))) },
      path: { kind: 'draw', steps: every((m) => Number(flown(m).toFixed(3))) },
      now: { kind: 'move', steps: every((m) => {
        const here = POINTS[Math.max(0, m.point - 1)]!;
        const next = POINTS[m.point];
        const f = next && m.point > 0 && m.chapter < 4 ? Math.min(1, Math.hypot(m.at[0] - here[0], m.at[1] - here[1])) : 0;
        return pose([x(Math.max(0, m.point - 1) + f), y(m.at[2])], 1, 0, m.point ? 1 : 0);
      }) },
      point: { kind: 'text', steps: every((m) => (m.point ? `${m.point} of 12` : 'outside')) },
      says: { kind: 'text', steps: every((m) => m.says) },
    },
    steps: [
      { title: 'Enter.', text: 'It takes off from a low platform and goes in at 1.2 m.', seconds: 0 },
      { title: 'Look.', text: 'At each point it takes four photos at 1.2 m and four at 40 cm, searching for QR codes.', seconds: 0 },
      { title: 'Choose the height.', text: 'A window can be low or high, so it changes height before it crosses.', seconds: 0 },
      { title: 'Repeat.', text: 'The same for the twelve points, one meter at a time.', seconds: 0 },
      { title: 'Leave.', text: 'It goes out through the last window and lands in the middle of the arena.', seconds: 0 },
    ].map((s, i) => ({ ...s, seconds: Number((steps[i]!.length * 0.1).toFixed(2)) })),
    still: 3.45,
    note: 'Blue windows are low and orange ones are high. The walls follow the plan in the rules.',
  };
};
