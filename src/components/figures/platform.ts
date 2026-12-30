/** IMAV 2025, from the tunnel of gates to the platform. The numbers come from the code of the mission and from obstacle_detector.py of the Nectar SDK v0.1.0, and the room from the rules */
import { along, between, ease, type FigureData, mix, moving, pose, trail } from '~/lib/ink/figure';
import { during, INK, Pen, type Point, WASH } from '~/lib/ink/pen';
import { screen, screenHeight } from '~/lib/ink/screen';
import { drone, type Place, Space } from '~/lib/ink/space';

const GATE = 1.5;
/** middle of the gates, which is the takeoff height */
const LOW = 1.3;
const HIGH = 2;
const ROW = 5.8;
const GATES = [2.3, 2.8, 3.3, 3.8, 4.3];
const START = 0.7;
const TURN = START + 6.5;
const ACROSS = 4.5;
const BACK = ROW - ACROSS;
const PLATFORM: Place = [2.5, BACK, 0.36];
const DOWN_FROM = 0.87;
const BLUE = '#2f7fc1';

/** the pole is 2.3 m after the turn and a little to the right of the drone */
const POLE = { x: TURN - 0.25, y: ROW - 2.3, radius: 0.15, height: 2.7 };
/** the drone stops when something is this close */
const NEAR = 1.3;
const STOP = ROW - POLE.y - POLE.radius - NEAR;
/** 50 cm when the edge of the obstacle is at the side of the image, and 1.3 m when it is in the middle */
const EDGE = (TURN - POLE.x - POLE.radius) / NEAR / Math.tan((37.5 * Math.PI) / 180);
const ASIDE = 0.5 + (1 - EDGE) * 0.8;
const PAST = 2.5;

const SECONDS = [3, 4, 4, 6, 6, 7];
const clock = (step: number, t: number) => SECONDS.slice(0, step).reduce((a, b) => a + b, 0) + t * SECONDS[step]!;

interface State {
  at: Place;
  /** the platform slides from side to side */
  slide: number;
  view: 'front' | 'down';
}
const slide = (seconds: number) => Math.sin(seconds * 1.15) * 0.42;

const mission = (step: number, t: number): State => {
  const now = clock(step, t);
  const front = (at: Place): State => ({ at, slide: slide(now), view: 'front' });
  if (step === 0) return front([START, mix(ROW + 0.95, ROW, between(t, 0.1, 0.75)), mix(LOW - 0.35, LOW, between(t, 0.1, 0.75))]);
  if (step === 1) return front([mix(START, TURN, ease(t)), ROW, LOW]);
  if (step === 2) return front([TURN, ROW - STOP * between(t, 0.5, 0.9), mix(LOW, HIGH, between(t, 0, 0.3))]);
  if (step === 3) return front([TURN + ASIDE * (between(t, 0.05, 0.3) - between(t, 0.72, 0.97)), ROW - STOP - PAST * between(t, 0.32, 0.7), HIGH]);
  if (step === 4) {
    if (t < 0.6) return front([TURN - 3 * between(t, 0.32, 0.6), mix(ROW - STOP - PAST, BACK, between(t, 0, 0.2)), HIGH]);
    return { at: [mix(TURN - 3, PLATFORM[0], between(t, 0.6, 0.92)), BACK + slide(now) * between(t, 0.85, 1), HIGH], slide: slide(now), view: 'down' };
  }
  const down = Math.min(1, t / 0.72);
  const landing = between(t, 0.76, 0.86);
  const late = 0.16 * between(t, 0, 0.1) * (1 - landing);
  return { at: [PLATFORM[0], BACK + slide(now - late), mix(mix(HIGH, DOWN_FROM, down), PLATFORM[2] + 0.4, landing)], slide: slide(now), view: 'down' };
};

export const platformFigure = (): FigureData => {
  const pen = new Pen(11);
  const scene = new Space(pen, 24, 33, 51, [36, 330]);
  const local = new Space(pen, 24, 33, 51, [0, 0]);
  const states = along(6, 40, mission);
  const every = <T>(f: (s: State, step: number, index: number) => T) => states.map((l, step) => l.map((s, i) => f(s, step, i)));

  const bar = (a: Place, b: Place) => {
    const p = scene.all([a, b]);
    return pen.line(p, { width: 5, shake: 0.15 }) + pen.line(p, { width: 3, color: BLUE, shake: 0.15 });
  };
  const [front, far] = [ROW - GATE / 2, ROW + GATE / 2];
  const [bottom, top] = [LOW - GATE / 2, LOW + GATE / 2];
  const gatesBehind = GATES.map((x) => bar([x, far, bottom], [x, far, top])).join('');
  const base = bar([GATES[0]!, ROW, 0.06], [GATES.at(-1)!, ROW, 0.06]) + GATES.map((x) => bar([x, ROW - 0.45, 0.06], [x, ROW + 0.45, 0.06]) + bar([x, ROW, 0.06], [x, ROW, bottom]) + bar([x, front, bottom], [x, far, bottom])).join('');
  const gatesBefore = GATES.map((x) => bar([x, front, top], [x, far, top]) + bar([x, front, bottom], [x, front, top])).join('');

  /** the board with the letter H, drawn around its middle */
  const board = (() => {
    const half = 0.5;
    const h: Place[][] = [[[-0.14, -0.22, 0], [-0.14, 0.22, 0]], [[0.14, -0.22, 0], [0.14, 0.22, 0]], [[-0.14, 0, 0], [0.14, 0, 0]]];
    const under = -PLATFORM[2];
    return [
      local.lines([[[-0.4, -0.4, -0.04], [-0.4, -0.4, under]], [[0.4, -0.4, -0.04], [0.4, -0.4, under]], [[0.4, 0.4, -0.04], [0.4, 0.4, under]]], { width: 2.6 }),
      local.box([-half, -half, -0.06], [1, 1, 0.06], { width: 1.5 }),
      local.line(local.ring([0, 0, 0], 0.37, 30), { width: 1.8 }),
      local.lines(h, { width: 3, shake: 0.1 }),
    ].join('');
  })();
  const rails = scene.lines([[[PLATFORM[0] - 0.4, BACK - 1.15, 0], [PLATFORM[0] - 0.4, BACK + 1.15, 0]], [[PLATFORM[0] + 0.4, BACK - 1.15, 0], [PLATFORM[0] + 0.4, BACK + 1.15, 0]]], { width: 1.6 });
  const smoke = (() => {
    const [x, y] = scene.at([PLATFORM[0] - 0.85, BACK + 0.55, 0.3]);
    const puff = (dx: number, dy: number, r: number) => pen.wash(Array.from({ length: 16 }, (_, i): Point => [x + dx + Math.cos(i / 2.546) * r, y + dy + Math.sin(i / 2.546) * r * 0.72]), WASH.shade, 0.2);
    return scene.box([PLATFORM[0] - 1.1, BACK + 0.4, 0], [0.4, 0.3, 0.26], { width: 1.3 }) + puff(18, -8, 16) + puff(38, -20, 23) + puff(64, -16, 26) + puff(52, -38, 18) + puff(86, -34, 19);
  })();

  /** what a camera looks at, in front or below. Drawn around the drone */
  const ahead = (heading: number) => {
    const h = (heading * Math.PI) / 180;
    const turn = ([x, y, z]: Place): Place => [x * Math.cos(h) - y * Math.sin(h), x * Math.sin(h) + y * Math.cos(h), z];
    const corners = ([[1.5, 0.8, 0.5], [1.5, -0.8, 0.5], [1.5, -0.8, -0.5], [1.5, 0.8, -0.5]] as Place[]).map(turn);
    return local.view([0, 0, 0], corners, { opacity: 0.2 });
  };
  const below = local.view([0, 0, 0], [[-0.45, -0.6, -1], [0.45, -0.6, -1], [0.45, 0.6, -1], [-0.45, 0.6, -1]], { opacity: 0.22 });
  const body = (heading: number) => drone(pen, scene, { heading, size: 1.15, accent: '#c0392b' });
  const facing = (step: number, t: number) => (step < 2 || (step === 2 && t < 0.4) ? 0 : step < 4 || (step === 4 && t < 0.26) ? -90 : 180);
  const part = (i: number) => i / 40;

  const pole = (() => {
    const { x, y, radius, height } = POLE;
    const [left, right] = [scene.around, scene.around + 180].map((a) => [x + Math.cos((a * Math.PI) / 180) * radius, y + Math.sin((a * Math.PI) / 180) * radius] as Point) as [Point, Point];
    const half = (z: number, from: number) => Array.from({ length: 11 }, (_, i): Place => {
      const a = ((scene.around + from + i * 18) * Math.PI) / 180;
      return [x + Math.cos(a) * radius, y + Math.sin(a) * radius, z];
    });
    const body = scene.all([[...left, height], ...half(0, 180).reverse(), [...right, height]]);
    return pen.fill(body, '#fff') + pen.fill(body, WASH.hose, 0.85) + pen.line(body, { width: 1.5, shake: 0.2 }) + pen.fill(scene.all(scene.ring([x, y, height], radius)), '#fff') + scene.line(scene.ring([x, y, height], radius), { width: 1.4, shake: 0.1 });
  })();
  /** the drone passes behind the pole and then in front of it */
  const behindPole = (s: State) => s.at[1] > POLE.y;

  // the flight before the last movement of the landing, which follows the platform
  const route = scene.all(states.slice(1, 5).flat().map((s) => s.at));
  const lengths = route.reduce<number[]>((sum, p, i) => [...sum, i ? sum[i - 1]! + Math.hypot(p[0] - route[i - 1]![0], p[1] - route[i - 1]![1]) : 0], []);
  const drawn = (step: number, i: number) => (step === 0 ? 0 : step === 5 ? 1 : lengths[(step - 1) * 41 + i]! / lengths.at(-1)!);

  const [mx, my] = scene.at([START, front - 0.55, 0]);
  const [nx, ny] = scene.at([TURN, front - 0.55, 0]);
  const beside = (y: number) => scene.at([TURN + ASIDE + 0.3, y, 0]);
  const svg = [
    scene.floor([0, 0], [9, 7]),
    gatesBehind + base,
    trail('route', route, WASH.path, 2),
    moving('sightAhead', ahead(0)),
    moving('sightAcross', ahead(-90)),
    moving('before', body(0)),
    gatesBefore,
    pole,
    during([5, 6], `<g opacity=".95">${smoke}</g>`, 0.25),
    rails,
    moving('board', board),
    moving('sightBack', ahead(180)),
    moving('downSight', below),
    moving('after', body(0)),
    during(2, pen.measure([mx, my], [nx, ny], '6.5 m in one movement', { gap: 24 })),
    during(4, pen.measure(beside(ROW - STOP - PAST), beside(ROW - STOP), '2.5 m', { gap: 22, anchor: 'start' })),
    pen.note([2, 60], scene.at([GATES[0]!, far, top + 0.02]), 'five gates of 1.5 m', { bend: -0.14, from: [150, 56] }),
    during([3, 4], pen.note([500, 40], scene.at([POLE.x, POLE.y, POLE.height]), 'pole', { bend: 0.14 }), 0.5),
    pen.note([40, 420], scene.at([PLATFORM[0] - 0.5, BACK - 0.5, PLATFORM[2]]), 'platform that slides', { bend: -0.2 }),
    during([5, 6], pen.note([10, 200], scene.at([PLATFORM[0] - 1.1, BACK + 0.55, 0.2]), 'smoke machine', { bend: -0.12, from: [104, 204] }), 0.3),
  ].join('');

  // the two cameras share the screen. Both have pictures of four by three
  const W = 320;
  const H = 240;
  const focal = 465 / 2;
  const square = pen.edges([[-50, -50], [50, -50], [50, 50], [-50, 50]], { width: 8, color: INK, over: 0, shake: 0.3 }) + pen.edges([[-50, -50], [50, -50], [50, 50], [-50, 50]], { width: 5, color: BLUE, over: 0, shake: 0.3 });
  const mark = (() => {
    const c: Point[] = Array.from({ length: 41 }, (_, i) => [Math.cos((i / 40) * 6.2832) * 37, Math.sin((i / 40) * 6.2832) * 37]);
    const edge: Point[] = [[-50, -50], [50, -50], [50, 50], [-50, 50]];
    return pen.fill(edge, '#fff') + pen.edges(edge, { width: 1.6, over: 0 }) + pen.line(c, { width: 4, shake: 0.2 }) + pen.lines([[[-14, -20], [-14, 20]], [[14, -20], [14, 20]], [[-14, 0], [14, 0]]], { width: 6, shake: 0.2 });
  })();
  const zone = (radius: number) => pen.line(Array.from({ length: 41 }, (_, i): Point => [W / 2 + Math.cos((i / 40) * 6.2832) * radius, H / 2 + Math.sin((i / 40) * 6.2832) * radius]), { width: 1.8, color: WASH.target, dash: 7 });
  /** the depth camera has 75 degrees of width. The pole is drawn in centimeters around its middle */
  const wide = W / 2 / Math.tan((37.5 * Math.PI) / 180);
  const shaft: Point[] = [[-15, (HIGH - POLE.height) * 100], [15, (HIGH - POLE.height) * 100], [15, HIGH * 100], [-15, HIGH * 100]];
  const seenPole = (color: string, opacity: number) => pen.fill(shaft, color, opacity) + pen.edges(shaft, { width: 2, over: 0, shake: 0.2 });
  const away = (s: State) => s.at[1] - POLE.y - POLE.radius;
  const inFront = (s: State, step: number, i: number) => (step === 2 || step === 3) && facing(step, part(i)) === -90 && away(s) > 0.3;
  const stopped = (s: State) => away(s) < NEAR + 0.02;
  const showPole = (close: boolean) => every((s, step, i) => {
    const k = wide / Math.max(0.3, away(s)) / 100;
    return pose([W / 2 + (s.at[0] - POLE.x) * 100 * k, H / 2], k, 0, inFront(s, step, i) && stopped(s) === close ? 1 : 0);
  });
  const perMeter = (s: State) => 1359 / (s.at[2] - PLATFORM[2]) / 5.125;
  const camera = screen(
    pen,
    'platform-camera',
    [W, H],
    [
      ...[...GATES].reverse().map((_, i) => moving(`gate${GATES.length - 1 - i}`, square)),
      moving('poleFar', seenPole(WASH.shade, 0.3)),
      moving('poleNear', seenPole(WASH.hose, 0.85)),
      moving('mark', mark),
      during(1, zone(35)),
      during(6, zone(12)),
    ].join(''),
    [
      { name: 'camera', track: 'which' },
      { name: 'height', track: 'height' },
      { name: 'reads', track: 'reads' },
    ],
    { column: 78 },
  );

  return {
    panels: [
      { size: [612, 440], label: 'The drone crosses a tunnel of five gates, turns right, goes around a pole and lands on a platform that slides from side to side', svg },
      { size: [W, screenHeight(H, 3)], label: 'What the camera in use sees at the same moment, first the gates and the pole in front and then the letter H below', svg: camera },
    ],
    tracks: {
      board: { kind: 'move', steps: every((s) => pose(scene.at([PLATFORM[0], BACK + s.slide, PLATFORM[2]]))) },
      route: { kind: 'draw', steps: every((_, step, i) => Number(drawn(step, i).toFixed(3))) },
      before: { kind: 'move', steps: every((s) => pose(scene.at(s.at), 1, 0, behindPole(s) ? 1 : 0)) },
      after: { kind: 'move', steps: every((s) => pose(scene.at(s.at), 1, 0, behindPole(s) ? 0 : 1)) },
      ...Object.fromEntries(Object.entries({ sightAhead: 0, sightAcross: -90, sightBack: 180 }).map(([name, h]) => [name, { kind: 'move', steps: every((s, step, i) => pose(scene.at(s.at), 1, 0, step !== 1 && s.view === 'front' && facing(step, part(i)) === h && (step !== 3 || behindPole(s)) ? 1 : 0)) }])),
      poleFar: { kind: 'move', steps: showPole(false) },
      poleNear: { kind: 'move', steps: showPole(true) },
      downSight: { kind: 'move', steps: every((s) => pose(scene.at([s.at[0], s.at[1], s.at[2]]), Math.max(0.1, s.at[2] - PLATFORM[2]), 0, s.view === 'down' && s.at[2] > DOWN_FROM - 0.05 ? 1 : 0)) },
      ...Object.fromEntries(GATES.map((x, k) => [`gate${k}`, { kind: 'move', steps: every((s, step) => {
        const d = x - s.at[0];
        if (step > 1 || d < 0.22) return pose([W / 2, H / 2], 20, 0, 0);
        return pose([W / 2 + ((s.at[1] - ROW) * focal) / d, H / 2 + ((s.at[2] - LOW) * focal) / d], (GATE * focal) / d / 100);
      }) }])),
      mark: { kind: 'move', steps: every((s) => {
        if (s.view !== 'down' || s.at[2] < PLATFORM[2] + 0.42) return pose([W / 2, H * 3], 1, 0, 0);
        const k = perMeter(s);
        return pose([W / 2 + (BACK + s.slide - s.at[1]) * k, H / 2 + (PLATFORM[0] - s.at[0]) * k], k / 100);
      }) },
      which: { kind: 'text', steps: every((s, step) => (s.view === 'down' ? 'underneath' : step === 0 ? 'front' : step === 1 ? 'front, not used here' : 'front, with depth')) },
      height: { kind: 'text', steps: every((s) => `${s.at[2].toFixed(2)} m`) },
      reads: { kind: 'text', steps: every((s, step, i) => {
        const t = part(i);
        if (step === 0) return t > 0.75 ? 'gate in the middle' : 'gate to one side';
        if (step === 1) return 'only the distance flown';
        if (step === 2) return stopped(s) ? 'something at 1.3 m' : 'nothing within 1.3 m';
        if (step === 3) return t < 0.31 ? `${ASIDE.toFixed(1)} m to the left` : t < 0.71 ? '2.5 m forward' : 'back to its line';
        if (step === 4) return s.view === 'front' ? 'nothing within 1.3 m' : t < 0.8 ? 'searching for the H' : 'H found, following it';
        return t > 0.76 ? 'landing' : 'H found, following it';
      }) },
    },
    steps: [
      { title: 'Align.', text: 'It moves until the gate has stayed in the middle of the image for five frames.' },
      { title: 'Cross.', text: 'One movement of 6.5 m takes it through the five gates.' },
      { title: 'Turn right.', text: 'It climbs to 2 m and flies across the room. The depth camera stops it when something is 1.3 m ahead.' },
      { title: 'Go around the pole.', text: 'The pole is a little to the right, so it moves 1.2 m to the left, 2.5 m forward and back to its line.' },
      { title: 'Find the H.', text: 'It turns right again, and the camera underneath searches while it moves forward in short steps.' },
      { title: 'Land.', text: 'It goes down at 8 cm/s, correcting all the way, and lands from 87 cm.' },
    ].map((s, i) => ({ ...s, seconds: SECONDS[i]! })),
    still: 3.2,
  };
};
