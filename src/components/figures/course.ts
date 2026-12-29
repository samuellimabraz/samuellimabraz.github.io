/** IMAV 2026, the obstacle course after the first window. The heights and distances come from config.py of the mission and the arena from the rules */
import { along, between, type FigureData, mix, moving, pose, type Track, trail } from '~/lib/ink/figure';
import { during, Pen, type Point, WASH } from '~/lib/ink/pen';
import { drone, type Place, Space } from '~/lib/ink/space';

const BLUE = '#2f7fc1';
const POST = '#8a5a3b';
/** half of the space between the posts of the windows and of the bars */
const HALF = 0.75;
/** meters after the first window */
const RED = 1;
const BLUES = [2, 3];
const TUBES = 4;
const REAR = 4.75;
const WINDOW = 5.75;
/** middle of the blue opening of the windows, which is on the left */
const OPENING = 0.29;
const RED_HEIGHT = 1.98;
const BLUE_HEIGHT = 0.8;

/** the heights of the flight are measured from the legs */
const LEGS = 0.36;
const OVER = 2.71;
const UNDER = 0.18;
const AROUND = 1.2;
const GAP = 1.4;
const LANE = -0.21;

const mission = (step: number, t: number): Place => {
  const forward = GAP - 0.3;
  if (step === 0) {
    const go = between(t, 0.5, 1);
    return [mix(0.35, forward, go), mix(OPENING, LANE, go), mix(1.1, OVER, between(t, 0, 0.55))];
  }
  if (step === 1) return [mix(forward, GAP, between(t, 0, 0.6)), LANE, OVER];
  if (step === 2) return [GAP, LANE, mix(OVER, UNDER, between(t, 0, 0.95))];
  if (step === 3) return [mix(GAP, GAP + 2.3, between(t, 0, 0.95)), LANE, UNDER];
  return [mix(GAP + 2.3, GAP + 3.9, between(t, 0.42, 0.72)), mix(mix(LANE, LANE - 0.9, between(t, 0.18, 0.42)), OPENING - 0.2, between(t, 0.72, 0.97)), mix(UNDER, AROUND, between(t, 0, 0.18))];
};

export const courseFigure = (): FigureData => {
  const pen = new Pen(31);
  const scene = new Space(pen, 24, 22, 94, [92, 300]);
  const local = new Space(pen, 24, 22, 94, [0, 0]);
  const count = 26;
  const states = along(5, count, mission);
  const every = <T>(f: (p: Place, step: number, index: number) => T) => states.map((l, step) => l.map((p, i) => f(p, step, i)));
  const body = ([x, y, z]: Place): Place => [x, y, z + LEGS];

  const rod = (a: Place, b: Place, width: number, color: string) => {
    const p = scene.all([a, b]);
    return pen.line(p, { width: width + 2, shake: 0.15 }) + pen.line(p, { width, color, shake: 0.15 });
  };
  const post = (x: number, side: number, height: number) => rod([x, side * HALF, 0], [x, side * HALF, height], 2.6, POST) + scene.lines([[[x - 0.18, side * HALF, 0], [x + 0.18, side * HALF, 0]]], { width: 2.4 });
  const bar = (x: number, z: number, color: string) => post(x, 1, 2) + rod([x, HALF + 0.06, z], [x, -HALF - 0.06, z], 3.2, color);

  /** a board with the large blue opening and the small red one */
  const window = (x: number) => {
    const rect = (y0: number, y1: number, z0: number, z1: number) => scene.all([[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]]);
    const outline = (p: Point[]) => `M${p.map((q) => q.map((n) => n.toFixed(1)).join(' ')).join('L')}z`;
    const board = rect(-HALF, HALF, 0.9, 1.5);
    const openings = [[-0.01, 0.59, 0.95, 1.45, BLUE], [-0.63, -0.23, 1, 1.4, WASH.hose]] as const;
    const holes = openings.map(([a, b, c, d]) => rect(a, b, c, d));
    return [
      post(x, 1, 1.6),
      `<path d="${[board, ...holes].map(outline).join('')}" fill="${WASH.wood}" fill-rule="evenodd" opacity=".85"/>`,
      pen.edges(board, { width: 1.3 }),
      ...holes.map((h, i) => pen.edges(h, { width: 5, over: 0, shake: 0.1 }) + pen.edges(h, { width: 3.2, color: openings[i]![4], over: 0, shake: 0.1 })),
      post(x, -1, 1.6),
    ].join('');
  };
  const tube = (a: Place, b: Place) => rod(a, b, 7.4, WASH.hose);

  // the drone is one drawing, shown in the place of the pile where it belongs
  const copies = 6;
  /** the detour is on the near side, in front of the tubes */
  const near = ([, y]: Place) => y < -0.6;
  const passed = (p: Place) => (near(p) ? copies - 1 : [RED, ...BLUES, TUBES, REAR].filter((at) => p[0] >= at).length);
  const slot = (i: number) => moving(`drone${i}`, i ? '<use href="#course-drone"/>' : `<g id="course-drone">${drone(pen, scene, {})}</g>`);
  const sight = (() => {
    const [w, l] = [Math.tan((43 * Math.PI) / 180), Math.tan((23.5 * Math.PI) / 180)];
    return local.view([0, 0, 0], ([[-l, -w], [l, -w], [l, w], [-l, w]] as Point[]).map(([x, y]) => [x, y, -1]), { opacity: 0.2 });
  })();

  const places = states.flat();
  const split = places.findIndex(near);
  const flown = places.map((p) => scene.at(body(p)));
  const lengths = flown.reduce<number[]>((sum, p, i) => [...sum, i ? sum[i - 1]! + Math.hypot(p[0] - flown[i - 1]![0], p[1] - flown[i - 1]![1]) : 0], []);
  /** how much of the line between two moments has been flown */
  const drawn = (from: number, to: number): Track => ({
    kind: 'draw',
    steps: every((_, step, i) => Number((Math.min(1, Math.max(0, (lengths[step * (count + 1) + i]! - lengths[from]!) / (lengths[to]! - lengths[from]!)))).toFixed(3))),
  });
  const floor = (x: number, y: number) => scene.at([x, y, 0]);
  const side = LANE - 0.9;

  const svg = [
    scene.floor([-0.5, -1.5], [6.5, 1.5]),
    moving('shadow', pen.wash(local.all(local.ring([0, 0, 0], 0.26, 14)), WASH.shade, 0.5)),
    trail('route', flown.slice(0, split + 1), WASH.path, 2),
    window(0),
    slot(0),
    bar(RED, RED_HEIGHT, WASH.hose),
    slot(1),
    bar(BLUES[0]!, BLUE_HEIGHT, BLUE),
    slot(2),
    bar(BLUES[1]!, BLUE_HEIGHT, BLUE),
    slot(3),
    tube([TUBES, 0.5, 0], [TUBES, 0.5, 2]) + tube([TUBES, 0.5, 0.46], [TUBES, -0.5, 0.46]) + tube([TUBES, 0.5, 1.9], [TUBES, -0.5, 0.92]) + tube([TUBES, -0.5, 0], [TUBES, -0.5, 2]),
    slot(4),
    tube([REAR, 0, 0], [REAR, 0, 2]),
    trail('detour', flown.slice(split), WASH.path, 2),
    slot(5),
    [RED, ...BLUES].map((x) => post(x, -1, 2)).join(''),
    during(2, moving('sight', sight)),
    window(WINDOW),
    during([2, 3], pen.measure(floor(RED, -HALF - 0.25), floor(BLUES[0]!, -HALF - 0.25), '1 m', { gap: 18 })),
    during(4, pen.measure(floor(GAP, -HALF - 0.25), floor(GAP + 2.3, -HALF - 0.25), '2.3 m', { gap: 18 })),
    during(5, pen.measure(floor(GAP + 2.3, side - 0.2), floor(GAP + 3.9, side - 0.2), '1.6 m', { gap: 18 })),
    pen.note([250, 34], scene.at([RED, HALF, RED_HEIGHT + 0.02]), 'red bar, 1.98 m', { bend: -0.06 }),
    pen.note([430, 112], scene.at([BLUES[1]!, HALF, BLUE_HEIGHT]), 'blue bars, 80 cm', { bend: -0.06 }),
    pen.note([560, 166], scene.at([TUBES, 0.5, 1.98]), 'tubes', { bend: -0.14 }),
  ].join('');

  return {
    panels: [{ size: [720, 440], label: 'After the first window the drone flies over a red bar, goes down between the bars, passes under two blue bars and goes around the tubes to reach the second window', svg }],
    tracks: {
      ...Object.fromEntries(Array.from({ length: copies }, (_, k) => [`drone${k}`, { kind: 'move', steps: every((p) => pose(scene.at(body(p)), 1, 0, passed(p) === k ? 1 : 0)) }])),
      shadow: { kind: 'move', steps: every(([x, y]) => pose(floor(x, y))) },
      sight: { kind: 'move', steps: every((p) => pose(scene.at(body(p)), 1.15)) },
      route: drawn(0, split),
      detour: drawn(split, flown.length - 1),
    },
    steps: [
      { title: 'Over the red bar.', text: 'It climbs to 2.71 m, goes to the middle of the course and flies over the bar.', seconds: 4 },
      { title: 'Find the gap.', text: 'The camera underneath looks for the red bar and the first blue one, until the drone has been between them for five frames.', seconds: 3 },
      { title: 'Go down.', text: 'It goes down through this gap of 1 m, until its legs are 18 cm from the ground.', seconds: 3.5 },
      { title: 'Under the blue bars.', text: 'One movement of 2.3 m takes it under the two bars.', seconds: 3.5 },
      { title: 'Around the tubes.', text: 'It rises to 1.2 m, moves 90 cm to the right, 1.6 m forward and back to the left, in front of the second window.', seconds: 6 },
    ],
    still: 4.5,
  };
};
