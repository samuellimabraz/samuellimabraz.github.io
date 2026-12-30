/** SAE 2026, how the hook goes down beside the sphere. The numbers come from hook/core/constants.py and the arena from the rules */
import { along, between, type FigureData, mix, moving, pose } from '~/lib/ink/figure';
import { during, INK, label, Pen, type Point, WASH } from '~/lib/ink/pen';
import { screen, screenHeight } from '~/lib/ink/screen';
import { drone, hangingHook, HOOK, HOOK_PLACE, type Place, Space, YELLOW } from '~/lib/ink/space';

const HOSE = 1.7;
/** the hoses are at the same distance from the base, one on each side */
const APART = 2.5;
const TAKEOFF = 4.5;
const WORK = 3.7;
const RELEASE = 2.05;
const RETURN = 3;
/** the hook is this far to the left of the camera */
const HOOK_SIDE = 0.09;
const BASE: Point = [0, APART / 2];
const SPHERE: Place = [0.9, 0, HOSE];
const KEEP = 0.8;
const HEADINGS = [-20, -55, -90];
/** the drone is drawn larger than in real life, to show the hook */
const SIZE = 1.5;
/** parts of the last step in which the hook falls */
const FALL: Point = [0.12, 0.24];

interface State {
  camera: Place;
  heading: number;
  hanging: boolean;
}

/** where the drone is at each moment of the mission */
const mission = (step: number, t: number): State => {
  const [first, , across] = HEADINGS as [number, number, number];
  const away = Math.hypot(SPHERE[0] - BASE[0], SPHERE[1] - BASE[1]);
  const parked = [0, 1].map((i) => SPHERE[i]! - ((SPHERE[i]! - BASE[i]!) / away) * 0.75) as Point;
  const above = SPHERE[0] - KEEP - HOOK_SIDE;
  if (step === 0) return { camera: [...BASE, mix(0.4, TAKEOFF, between(t, 0.05, 0.9))], heading: first, hanging: true };
  if (step === 1) {
    const go = between(t, 0, 0.6);
    return { camera: [mix(BASE[0], parked[0], go), mix(BASE[1], parked[1], go), mix(TAKEOFF, WORK, between(t, 0.6, 1))], heading: first, hanging: true };
  }
  if (step === 2) {
    const go = between(t, 0.5, 1);
    return { camera: [mix(parked[0], above, go), mix(parked[1], 0.25, go), WORK], heading: mix(first, across, between(t, 0.05, 0.6)), hanging: true };
  }
  if (step === 3) return { camera: [above, mix(0.25, 0, between(t, 0.05, 0.25)), mix(WORK, RELEASE, between(t, 0.08, 0.92))], heading: across, hanging: true };
  const back = between(t, 0.65, 1);
  return { camera: [mix(above, BASE[0], back), mix(0, BASE[1], back), mix(RELEASE, RETURN, between(t, 0.35, 0.7))], heading: across, hanging: t < FALL[0] };
};

/** pixels in one meter of the hose, from the angle of the lens */
const density = (height: number): Point => {
  const depth = height - HOSE;
  return [1920 / (2 * depth * Math.tan((43 * Math.PI) / 180)), 1080 / (2 * depth * Math.tan((23.5 * Math.PI) / 180))];
};

export const hookFigure = (): FigureData => {
  const pen = new Pen(26);
  const scene = new Space(pen, 42, 16, 84, [228, 428]);
  const local = new Space(pen, 42, 16, 84, [0, 0]);
  const count = 25;
  const states = along(5, count, mission);
  const every = <T>(f: (s: State, step: number, index: number) => T) => states.map((l, step) => l.map((s, i) => f(s, step, i)));

  // the arena
  const END = 2.2;
  const post = (x: number, y: number) =>
    scene.lines([[[x, y - 0.3, 0], [x, y, HOSE + 0.1]], [[x, y + 0.3, 0], [x, y, HOSE + 0.1]]], { width: 2.4, over: 1.5 });
  const hose = (y: number) => {
    const p = scene.all(Array.from({ length: 13 }, (_, i): Place => [-END + (i * 2 * END) / 12, y, HOSE - Math.sin((i / 12) * Math.PI) * 0.03]));
    return pen.line(p, { width: 5, shake: 0.2 }) + pen.line(p, { width: 3.2, color: WASH.hose, shake: 0.2 });
  };
  const base = (() => {
    const ring = (r: number) => scene.ring([...BASE, 0], r, 30);
    const ticks = [0, 1, 2, 3].map((i): Place[] => [0.3, 0.4].map((r) => [BASE[0] + Math.cos((i * Math.PI) / 2) * r, BASE[1] + Math.sin((i * Math.PI) / 2) * r, 0]));
    return pen.fill(scene.all(ring(0.4)), '#3f63b5', 0.8) + scene.line(ring(0.4), { width: 1.4, shake: 0.12 }) + scene.lines(ticks, { width: 2.4, shake: 0 });
  })();

  // the drone, once for each direction, and what its camera sees one meter below
  const seen = (heading: number): Place[] => {
    const h = (heading * Math.PI) / 180;
    const w = Math.tan((43 * Math.PI) / 180);
    const l = Math.tan((23.5 * Math.PI) / 180);
    return ([[l, w], [l, -w], [-l, -w], [-l, w]] as Point[]).map(([x, y]) => [x * Math.cos(h) - y * Math.sin(h), x * Math.sin(h) + y * Math.cos(h), -1]);
  };
  const nearest = (s: State) => HEADINGS.reduce((best, h) => (Math.abs(h - s.heading) < Math.abs(best - s.heading) ? h : best));
  const rising = (s: State, step: number) => step === 0 && s.camera[2] < HOSE + 0.5;

  // the hook alone, after the servo opens
  const carried = HOOK_PLACE[2] * SIZE;
  const resting = HOSE + 0.03;
  const fall = (i: number) => between(i / count, ...FALL) ** 2;
  const hookAlone = hangingHook(pen, new Space(pen, 42, 16, 84 * SIZE, [0, 0]), HEADINGS[2]!);
  const spot = (z: number) => scene.at([SPHERE[0] - KEEP, 0, z]);

  // the same moment from the side, in a circle
  const ZOOM = 290;
  const middle: Point = [470, 84];
  const lens = `cx="${middle[0]}" cy="${middle[1]}" r="70"`;
  const hoseY = middle[1] + 34;
  const side = HOOK.map(([a, up]): Point => [a * ZOOM, -up * ZOOM]);
  const sideOf = (z: number): Point => [middle[0], hoseY - (z + HOOK_PLACE[2] - HOSE) * ZOOM];
  const closeUp = [
    `<clipPath id="hook-side"><circle ${lens}/></clipPath>`,
    `<circle ${lens} fill="#f3f6f1"/>`,
    '<g clip-path="url(#hook-side)">',
    moving('belly', pen.fill([[-46, -24], [46, -24], [38, -3], [-38, -3]], '#2a332e') + pen.fill([[-5, -4], [5, -4], [5, 3], [-5, 3]], INK)),
    moving('ring', pen.line(side, { width: 7, shake: 0 }) + pen.line(side, { width: 4.4, color: YELLOW, shake: 0 })),
    `<circle cx="${middle[0]}" cy="${hoseY}" r="4.4" fill="${WASH.hose}" stroke="${INK}" stroke-width="1.5"/>`,
    '</g>',
    `<circle ${lens} fill="none" stroke="${INK}" stroke-width="1.7"/>`,
    label([middle[0] + 78, middle[1] + 92], 'the hook from the side', { anchor: 'end' }),
  ].join('');

  const [px, py] = scene.at([-END, -0.3, 0]);
  const [, top] = scene.at([-END, -0.3, HOSE]);
  const [near, far] = [SPHERE[0] - KEEP, SPHERE[0]].map((x) => scene.at([x, 0, HOSE - 0.3])) as [Point, Point];

  const svg = [
    scene.floor([-2.5, -0.5], [2.5, 3]),
    `<g opacity=".55">${post(-END, APART)}${post(END, APART)}${hose(APART)}</g>`,
    base,
    moving('shadow', pen.wash(local.all(local.ring([0, 0, 0], 0.3, 14)), WASH.shade, 0.5)),
    `<path data-track="plumb" fill="none" stroke="${INK}" stroke-opacity=".45" stroke-width="1.1" stroke-dasharray="3 4"/>`,
    moving('rising', `<g id="hook-drone">${drone(pen, scene, { heading: HEADINGS[0], hook: true, size: SIZE })}</g>`),
    post(-END, 0) + post(END, 0) + hose(0),
    scene.ball(SPHERE, 0.125, WASH.target),
    during([4, 5], pen.measure(near, far, '80 cm', { gap: 17, anchor: 'start' })),
    ...HEADINGS.map((h, i) => moving(`view${i}`, pen.wash(local.all(seen(h)), WASH.camera, 0.24) + pen.edges(local.all(seen(h)), { width: 1, color: WASH.camera, over: 1 }) + local.lines(seen(h).map((c) => [[0, 0, 0], c]), { width: 0.7, color: WASH.camera, opacity: 0.8, shake: 0.1 }))),
    moving('left', hookAlone),
    moving('drone0', '<use href="#hook-drone"/>'),
    ...HEADINGS.slice(1).map((heading, i) => moving(`drone${i + 1}`, drone(pen, scene, { heading, hook: true, size: SIZE }))),
    moving('empty', drone(pen, scene, { heading: HEADINGS[2], size: SIZE })),
    pen.measure([px - 12, py], [px - 12, top], '1.7 m', { gap: 26, side: -1 }),
    pen.note([410, 468], scene.at([BASE[0] + 0.3, BASE[1] - 0.2, 0]), 'takeoff base', { bend: -0.1 }),
    during([1, 2, 3], pen.note([346, 226], scene.at([SPHERE[0] + 0.07, 0, HOSE + 0.1]), 'sphere', { bend: 0.1 }), 0.4),
    moving('closeUp', closeUp),
  ].join('');

  // the picture of the camera, six times smaller than the real one
  const W = 320;
  const H = 180;
  const place = (s: State, [x, y]: Place): Point => {
    const h = (s.heading * Math.PI) / 180;
    const [dx, dy] = [x - s.camera[0], y - s.camera[1]];
    const front = dx * Math.cos(h) + dy * Math.sin(h);
    const side = dx * Math.sin(h) - dy * Math.cos(h);
    const [a, b] = density(s.camera[2]);
    return [W / 2 + (side * a) / 6, H / 2 - (front * b) / 6];
  };
  /** closer than this the hose does not fit in the image */
  const LOWEST = HOSE + 0.3;
  const high = (s: State) => s.camera[2] > LOWEST;
  const circle: Point[] = Array.from({ length: 25 }, (_, i) => [Math.cos((i / 24) * 6.2832) * 10, Math.sin((i / 24) * 6.2832) * 10]);
  const camera = screen(
    pen,
    'hook-camera',
    [W, H],
    [
      ...['otherSeen', 'hoseSeen'].map((name) => moving(name, pen.line([[-700, 0], [700, 0]], { width: 8, shake: 0 }) + pen.line([[-700, 0], [700, 0]], { width: 5.6, color: WASH.hose, shake: 0 }))),
      moving('sphereSeen', `${pen.fill(circle, WASH.target, 0.9)}${pen.line(circle, { width: 1.2, shake: 0.2 })}`),
      moving('hookSeen', `<circle r="8" fill="${YELLOW}" stroke="${INK}" stroke-width="1.6"/><path d="M-13 0H13M0 -13V13" stroke="${INK}" stroke-width="1.6"/>`),
      label([W / 2 + 6, 15], 'center of the image', { name: 'small' }),
    ].join(''),
    [
      { name: 'height', track: 'height' },
      { name: 'hose', track: 'meter' },
      { name: 'hook', track: 'hookAt' },
    ],
    { column: 72 },
  );

  return {
    panels: [
      { size: [560, 478], label: 'The drone takes off from the base between the two hoses, approaches the sphere, turns to the hose, comes down over it, drops the hook on the hose and goes back', svg },
      { size: [W, screenHeight(H, 3)], label: 'What the camera under the drone sees at the same moment, with the hose, the sphere and the place of the hook', svg: camera },
    ],
    tracks: {
      rising: { kind: 'move', steps: every((s, step) => pose(scene.at(s.camera), 1, 0, rising(s, step) ? 1 : 0)) },
      ...Object.fromEntries(HEADINGS.map((h, i) => [`drone${i}`, { kind: 'move', steps: every((s, step) => pose(scene.at(s.camera), 1, 0, nearest(s) === h && s.hanging && !rising(s, step) ? 1 : 0)) }])),
      empty: { kind: 'move', steps: every((s) => pose(scene.at(s.camera), 1, 0, s.hanging ? 0 : 1)) },
      ...Object.fromEntries(HEADINGS.map((h, i) => [`view${i}`, { kind: 'move', steps: every((s, step) => pose(scene.at(s.camera), Math.max(0.05, s.camera[2] - HOSE), 0, step < 4 && nearest(s) === h && s.camera[2] > HOSE + 0.2 ? 1 : 0)) }])),
      shadow: { kind: 'move', steps: every((s) => pose(scene.at([s.camera[0], s.camera[1], 0]))) },
      plumb: { kind: 'path', steps: every((s) => [...scene.at([s.camera[0], s.camera[1], 0]), ...scene.at([s.camera[0], s.camera[1], Math.max(0, s.camera[2] - 0.12)])].map((n) => Math.round(n * 10) / 10)) },
      left: { kind: 'move', steps: every((s, step, i) => pose(spot(step < 4 ? RELEASE + carried : mix(RELEASE + carried, resting, fall(i))), 1, 0, s.hanging ? 0 : 1)) },
      closeUp: { kind: 'move', steps: every((s, step) => pose([0, 0], 1, 0, step === 4 || (step === 3 && s.camera[2] < 2.4) ? 1 : 0)) },
      belly: { kind: 'move', steps: every((s) => pose(sideOf(s.camera[2]))) },
      ring: { kind: 'move', steps: every((s, step, i) => {
        const falling = step === 4 ? fall(i) : 0;
        const [x, y] = sideOf(s.hanging ? s.camera[2] : RELEASE);
        const swing = falling === 1 ? Math.sin((i / count - FALL[1]) * 34) * 9 * Math.exp(-(i / count - FALL[1]) * 9) : 0;
        return pose([x, mix(y, hoseY - 7, falling)], 1, swing);
      }) },
      ...Object.fromEntries([['hoseSeen', 0], ['otherSeen', APART]].map(([name, y]) => [name, { kind: 'move', steps: every((s) => {
        // measured from right to left, so the angle goes from 70 to 0 degrees and never crosses 180
        const seen = { ...s, camera: [s.camera[0], s.camera[1], Math.max(s.camera[2], LOWEST)] as Place };
        const [a, b] = [place(seen, [1, y as number, HOSE]), place(seen, [0, y as number, HOSE])];
        return pose(a, 1, (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, high(s) ? 1 : 0);
      }) }])),
      sphereSeen: { kind: 'move', steps: states.map((l) => l.map((s) => (high(s) ? pose(place(s, SPHERE), (0.125 * density(s.camera[2])[1]) / 60) : pose([W * 2, 0], 1, 0, 0)))) },
      hookSeen: { kind: 'move', steps: states.map((l) => l.map((s) => pose([W / 2 - (high(s) ? (HOOK_SIDE * density(s.camera[2])[0]) / 6 : 0), H / 2], 1, 0, high(s) && s.hanging ? 1 : 0))) },
      height: { kind: 'text', steps: states.map((l) => l.map((s) => `${s.camera[2].toFixed(2)} m`)) },
      meter: { kind: 'text', steps: states.map((l) => l.map((s) => (high(s) ? `${Math.round(density(s.camera[2])[0])} px in each meter` : 'not in the image'))) },
      hookAt: { kind: 'text', steps: states.map((l) => l.map((s) => (s.hanging ? (high(s) ? `${Math.round(HOOK_SIDE * density(s.camera[2])[0])} px left of the center` : 'closed') : 'released'))) },
    },
    steps: [
      { title: 'Find it.', text: 'It takes off from the middle of the arena to 4.5 m, and climbs until the model has seen the sphere in five frames.', seconds: 3.5 },
      { title: 'Get close.', text: 'It stops 75 cm before the sphere and goes down to 3.7 m.', seconds: 3.5 },
      { title: 'Turn.', text: 'It picks the longer side of the hose and turns until the hose is across its front.', seconds: 3.5 },
      { title: 'Come down.', text: 'The hose guides it forward and the sphere sideways. The place of the hook in the image is calculated again at every height.', seconds: 7 },
      { title: 'Release.', text: 'At 2.05 m the servo opens, the hook falls on the hose and the drone goes back to the base.', seconds: 5 },
    ],
    still: 3.9,
  };
};
