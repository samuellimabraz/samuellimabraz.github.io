/**
 * CBR 2025, how the bases are found. The flight below follows the rules of the mission, with the numbers of
 * mapping/mapping/constants.py. Only the places of the bases are invented, because nobody knew them before a flight.
 */
import { type FigureData, mix, moving, pose, trail } from '~/lib/ink/figure';
import { during, Pen, type Point, WASH } from '~/lib/ink/pen';
import { screen, screenHeight } from '~/lib/ink/screen';
import { drone, type Place, Space } from '~/lib/ink/space';

const HEIGHT = 2.4;
const CENTER = 1.2;
const GAP = 1.25;
const SAME = 0.75;
const START: Point = [6.95, 1.05];
/** x, y and the height of the plate */
const BASES: Place[] = [
  [4.55, 2.2, 0.5],
  [1.7, 4.9, 1.2],
  [5.35, 5.55, 0.9],
];
const WIDE = Math.tan((31.1 * Math.PI) / 180);
const TALL = Math.tan((24.4 * Math.PI) / 180);

/** the lanes, as grid.py makes them. Five columns of five photos */
const lanes: Point[] = Array.from({ length: 25 }, (_, n) => {
  const column = Math.floor(n / 5);
  const i = column % 2 ? 4 - (n % 5) : n % 5;
  return [START[0] - 0.5 - i * GAP, START[1] + 0.75 + column * GAP];
});

interface Moment {
  at: Place;
  visited: number;
  photos: number;
  chapter: number;
  says: string;
}

/** flies the mission and writes down a moment every "tick" seconds */
const fly = (tick = 0.12): Moment[] => {
  const out: Moment[] = [];
  let at: Place = [...START, 0.4];
  let visited = 0;
  let photos = 0;
  let chapter = 0;
  const done: Place[] = [];
  const go = (to: Place, speed: number, says: string) => {
    const length = Math.hypot(to[0] - at[0], to[1] - at[1], to[2] - at[2]);
    const count = Math.max(1, Math.round(length / speed / tick));
    const from = at;
    for (let i = 1; i <= count; i++) out.push({ at: [0, 1, 2].map((k) => mix(from[k]!, to[k]!, i / count)) as Place, visited, photos, chapter, says });
    at = to;
  };
  const wait = (seconds: number, says: string) => {
    for (let i = 0; i < seconds / tick; i++) out.push({ at, visited, photos, chapter, says });
  };
  go([...START, HEIGHT], 2.2, 'taking off');
  for (const [n, point] of lanes.entries()) {
    const quick = done.length > 0 && chapter === 4;
    go([...point, HEIGHT], quick ? 5 : 2, 'going to the next point');
    photos = n + 1;
    const seen = BASES.filter((b) => Math.abs(b[1] - point[1]) < WIDE * (HEIGHT - b[2]) && Math.abs(b[0] - point[0]) < TALL * (HEIGHT - b[2]));
    const fresh = seen.find((b) => !done.some((d) => Math.hypot(d[0] - b[0], d[1] - b[1]) < SAME));
    if (fresh) {
      if (!done.length) chapter = 1;
      wait(quick ? 0.3 : 2.4, 'a base, and it is new');
      if (chapter === 1) chapter = 2;
      go([fresh[0], fresh[1], HEIGHT], quick ? 3.4 : 1.1, 'centering over the base');
      go([fresh[0], fresh[1], fresh[2] + CENTER], quick ? 3 : 0.9, 'coming down, still centering');
      go([fresh[0], fresh[1], fresh[2] + 0.4], quick ? 2 : 0.9, 'landing');
      done.push(fresh);
      visited = done.length;
      wait(quick ? 0.4 : 1, 'landed, base saved');
      go([fresh[0], fresh[1], HEIGHT], quick ? 4 : 1.6, 'taking off again');
    } else if (seen.length) {
      if (chapter === 2) chapter = 3;
      wait(quick ? 0.12 : 1.6, 'a base visited before, ignored');
    } else {
      if (chapter === 3) chapter = 4;
      wait(quick ? 0.1 : 0.45, 'nothing here');
    }
  }
  go([...START, HEIGHT], 3.4, 'going back to the start');
  go([...START, 0.4], 2, 'landing');
  wait(0.5, 'done');
  return out;
};

export const mappingFigure = (): FigureData => {
  const pen = new Pen(8);
  const scene = new Space(pen, 32, 36, 54, [18, 330]);
  const local = new Space(pen, 32, 36, 54, [0, 0]);
  const moments = fly();
  const steps = [0, 1, 2, 3, 4].map((c) => moments.filter((m) => m.chapter === c));
  const every = <T>(f: (m: Moment) => T) => steps.map((l) => l.map(f));

  const board = (space: Space, [x, y, z]: Place, thick = 0.07) => {
    const top: Place[] = [[x - 0.5, y - 0.5, z], [x + 0.5, y - 0.5, z], [x + 0.5, y + 0.5, z], [x - 0.5, y + 0.5, z]];
    return (
      (z > 0.15 ? space.box([x - 0.42, y - 0.42, 0], [0.84, 0.84, z - thick], { width: 1.2 }) : '') +
      space.box([x - 0.5, y - 0.5, z - thick], [1, 1, thick], { width: 1.3 }) +
      pen.fill(space.all(top), '#4b4390', 0.85) +
      pen.edges(space.all(top), { width: 1.4 }) +
      space.line(space.ring([x, y, z], 0.33, 26), { width: 2.4, color: '#f2cf35', shake: 0.1 }) +
      space.lines([[[x - 0.2, y - 0.2, z], [x + 0.2, y + 0.2, z]], [[x + 0.2, y - 0.2, z], [x - 0.2, y + 0.2, z]]], { width: 2.4, color: '#f2cf35', shake: 0.1 })
    );
  };
  const corners: Place[] = [[-TALL, -WIDE, -1], [TALL, -WIDE, -1], [TALL, WIDE, -1], [-TALL, WIDE, -1]];
  const post = (x: number, y: number) => scene.lines([[[x, y, 0], [x, y, 2.9]]], { width: 2.6, opacity: 0.5 });
  const rail = (a: Point, b: Point) => scene.lines([[[...a, 2.9], [...b, 2.9]]], { width: 1.5, opacity: 0.4 });
  const order = [...BASES.keys()].sort((a, b) => scene.at(BASES[a]!)[1] - scene.at(BASES[b]!)[1]);
  const path = scene.all([[...START, 0], ...lanes.map((p): Place => [...p, 0])]);
  const dots = lanes.map((p) => scene.at([...p, 0]).map((n) => n.toFixed(1)).join(' '));
  const lengths = path.reduce<number[]>((sum, p, i) => [...sum, i ? sum[i - 1]! + Math.hypot(p[0] - path[i - 1]![0], p[1] - path[i - 1]![1]) : 0], []);
  const [ga, gb] = [scene.at([lanes[0]![0], 0.55, 0]), scene.at([lanes[1]![0], 0.55, 0])];
  const first = BASES[0]!;

  const svg = [
    scene.floor([0, 0], [8, 8]),
    post(0, 8) + rail([0, 8], [8, 8]) + rail([0, 0], [0, 8]) + post(0, 0) + post(8, 8),
    `<path d="${path.map((p, i) => `${i ? 'L' : 'M'}${p.map((n) => n.toFixed(1)).join(' ')}`).join('')}" fill="none" stroke="${WASH.path}" stroke-opacity=".45" stroke-width="1.4" stroke-dasharray="4 5"/>`,
    trail('lane', path, WASH.path, 2.4),
    `<path d="${dots.map((d) => `M${d}h.01`).join('')}" stroke="${WASH.path}" stroke-width="7" stroke-linecap="round"/>`,
    board(scene, [...START, 0.06]),
    ...order.map((i) => {
      const b = BASES[i]!;
      const ring = scene.all(scene.ring([b[0], b[1], 0.01], SAME, 40));
      return moving(`zone${i}`, pen.wash(ring, WASH.target, 0.42) + pen.line(ring, { width: 1.6, color: WASH.target, dash: 6 })) + board(scene, b);
    }),
    moving('view', pen.wash(local.all(corners), WASH.camera, 0.3) + pen.edges(local.all(corners), { width: 0.8, color: WASH.camera, over: 1 }) + local.lines(corners.map((c) => [[0, 0, 0], c]), { width: 0.5, color: WASH.camera, opacity: 0.8, shake: 0.05 })),
    moving('drone', drone(pen, scene, { heading: 180, size: 1.2 })),
    pen.measure(ga, gb, '1.25 m', { gap: -27 }),
    during([3, 4, 5], pen.note([452, 392], scene.at([first[0] + 0.75, first[1] - 0.02, 0.01]), '75 cm around a visited base', { bend: 0.16 })),
    during([1, 2], pen.note([20, 432], scene.at([...lanes[4]!, 0]), 'one photo at each point', { bend: -0.12, from: [96, 416] }), 0.3),
  ].join('');

  // the photo, with the bases where the lens puts them
  const W = 320;
  const H = 240;
  const plate = (() => {
    const c = (r: number): Point[] => Array.from({ length: 33 }, (_, i) => [Math.cos((i / 32) * 6.2832) * r, Math.sin((i / 32) * 6.2832) * r]);
    const edge: Point[] = [[-50, -50], [50, -50], [50, 50], [-50, 50]];
    return pen.fill(edge, '#4b4390', 0.85) + pen.edges(edge, { width: 2.4 }) + pen.line(c(33), { width: 6, color: '#f2cf35', shake: 0.2 }) + pen.lines([[[-20, -20], [20, 20]], [[20, -20], [-20, 20]]], { width: 6, color: '#f2cf35', shake: 0.2 });
  })();
  const box = (color: string) => pen.edges([[-57, -57], [57, -57], [57, 57], [-57, 57]], { width: 4, color, over: 0, shake: 0.2 });
  const inPhoto = (m: Moment, b: Place): [Point, number] | undefined => {
    const depth = m.at[2] - b[2];
    if (depth < 0.42) return undefined;
    const k = W / (2 * depth * WIDE);
    return [[W / 2 + (b[1] - m.at[1]) * k, H / 2 + (b[0] - m.at[0]) * k], k];
  };
  const camera = screen(
    pen,
    'mapping-camera',
    [W, H],
    BASES.map((_, i) => moving(`base${i}`, plate) + moving(`new${i}`, box(WASH.target)) + moving(`old${i}`, box('#7d877f'))).join(''),
    [
      { name: 'photo', track: 'photo' },
      { name: 'height', track: 'height' },
      { name: 'result', track: 'says' },
    ],
    { column: 70 },
  );
  const boxes = (kind: 'base' | 'new' | 'old', i: number) =>
    every((m) => {
      const p = inPhoto(m, BASES[i]!);
      const known = m.visited > i;
      const centerIn = p && Math.abs(p[0][0] - W / 2) < W / 2 && Math.abs(p[0][1] - H / 2) < H / 2;
      const on = p && (kind === 'base' || (centerIn && known === (kind === 'old')));
      return p ? pose(p[0], p[1] / 100, 0, on ? 1 : 0) : pose([W / 2, H * 4], 1, 0, 0);
    });

  return {
    panels: [
      { size: [660, 470], label: 'The drone sweeps the arena in five lanes, takes a photo at each point, lands on the bases it finds and ignores the ones it has already visited', svg },
      { size: [W, screenHeight(H, 3)], label: 'The photo taken from the same place, with a box around each base', svg: camera },
    ],
    tracks: {
      drone: { kind: 'move', steps: every((m) => pose(scene.at(m.at))) },
      view: { kind: 'move', steps: every((m) => pose(scene.at(m.at), Math.max(0.05, m.at[2]), 0, m.at[2] > 1.9 ? 1 : 0)) },
      lane: { kind: 'draw', steps: every((m) => Number((lengths[m.photos]! / lengths.at(-1)!).toFixed(3))) },
      ...Object.fromEntries(BASES.map((_, i) => [`zone${i}`, { kind: 'move', steps: every((m) => pose([0, 0], 1, 0, m.visited > i ? 1 : 0)) }])),
      ...Object.fromEntries(BASES.flatMap((_, i) => (['base', 'new', 'old'] as const).map((k) => [`${k}${i}`, { kind: 'move', steps: boxes(k, i) }]))),
      photo: { kind: 'text', steps: every((m) => (m.photos ? `${m.photos} of 25` : 'not yet')) },
      height: { kind: 'text', steps: every((m) => `${m.at[2].toFixed(1)} m`) },
      says: { kind: 'text', steps: every((m) => m.says) },
    },
    steps: [
      { title: 'Sweep.', text: 'It flies in lanes at 2.4 m and takes a photo every 1.25 m.', seconds: 0 },
      { title: 'Place it.', text: 'A base appears. The height and the lens turn its place in the photo into a place on the floor.', seconds: 0 },
      { title: 'Land.', text: 'It centers, comes down to 1.2 m still centering, lands and takes off.', seconds: 0 },
      { title: 'Compare.', text: 'The same base appears again. It is closer than 75 cm to one visited, so it is ignored.', seconds: 0 },
      { title: 'Go on.', text: 'The rest of the arena is the same, until the last photo or the last base.', seconds: 0 },
    ].map((s, i) => ({ ...s, seconds: Number((steps[i]!.length * 0.12).toFixed(2)) })),
    still: 1.5,
    note: 'The places of the bases are an example. In the arena nobody knew them before the flight.',
  };
};
