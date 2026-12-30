/** SAE 2025, passing the four posts. The numbers come from slalom/slalom/constants.py of the mission */
import { type FigureData, mix, moving, pose, trail } from '~/lib/ink/figure';
import { during, Pen, type Point, WASH } from '~/lib/ink/pen';
import { screen, screenHeight } from '~/lib/ink/screen';
import { drone, type Place, Space } from '~/lib/ink/space';

const HEIGHT = 1.3;
const STOP = 1.56;
const TALL = 2.3;
/** the colors in the order of the mission, and the side where the drone passes */
const POSTS = [
  { color: WASH.hose, name: 'red', x: 3.4, y: 0, side: 1 },
  { color: '#1f9bb0', name: 'blue', x: 7, y: 0.25, side: -1 },
  { color: '#2b2f31', name: 'black', x: 10.6, y: -0.1, side: 1 },
  { color: '#e07fb4', name: 'pink', x: 14.2, y: 0.2, side: -1 },
];

interface Moment {
  at: Place;
  post: number;
  chapter: number;
  says: string;
}

const fly = (tick = 0.1): Moment[] => {
  const out: Moment[] = [];
  let at: Place = [0.4, -1.5, HEIGHT];
  const go = (x: number, y: number, speed: number, post: number, chapter: number, says: string) => {
    const from = at;
    const count = Math.max(1, Math.round(Math.hypot(x - from[0], y - from[1]) / speed / tick));
    for (let i = 1; i <= count; i++) out.push({ at: [mix(from[0], x, i / count), mix(from[1], y, i / count), HEIGHT], post, chapter, says });
    at = [x, y, HEIGHT];
  };
  const wait = (seconds: number, post: number, chapter: number, says: string) => {
    for (let i = 0; i < seconds / tick; i++) out.push({ at, post, chapter, says });
  };
  POSTS.forEach((p, i) => {
    const chapter = (n: number) => (i ? 4 : n);
    const quick = i ? 2.2 : 1;
    go(at[0], p.y + (at[1] < p.y ? -0.45 : 0.45), 0.6 * quick, i, chapter(0), `searching for ${p.name}`);
    go(at[0], p.y, 0.32 * quick, i, chapter(1), 'centering');
    wait(i ? 0.1 : 0.8, i, chapter(1), 'centered for 14 frames');
    go(p.x - STOP, p.y, 0.7 * quick, i, chapter(2), 'getting closer');
    wait(i ? 0.1 : 0.7, i, chapter(2), 'stop');
    go(at[0], p.y + p.side * 1.2, 0.9 * quick, i, chapter(3), `to the ${p.side > 0 ? 'left' : 'right'}`);
    go(p.x + 0.75, at[1], 1.1 * quick, i, chapter(3), 'forward');
  });
  return out;
};

export const slalomFigure = (): FigureData => {
  const pen = new Pen(31);
  const scene = new Space(pen, 14, 27, 40.5, [14, 176]);
  const local = new Space(pen, 14, 27, 40.5, [0, 0]);
  const moments = fly();
  const steps = [0, 1, 2, 3, 4].map((c) => moments.filter((m) => m.chapter === c));
  const every = <T>(f: (m: Moment) => T) => steps.map((l) => l.map(f));

  const board = ({ x, y }: (typeof POSTS)[number]) => scene.box([x - 0.5, y - 0.5, 0], [1, 1, 0.05], { wash: WASH.wood, opacity: 0.7, width: 1.3 });
  const post = ({ x, y, color }: (typeof POSTS)[number]) => {
    const p = scene.all([[x, y, 0.05], [x, y, TALL]]);
    return pen.line(p, { width: 8, shake: 0.1 }) + pen.line(p, { width: 5.4, color, shake: 0.1 });
  };
  const path = scene.all(moments.map((m): Place => [m.at[0], m.at[1], 0]));
  const lengths = path.reduce<number[]>((sum, p, i) => [...sum, i ? sum[i - 1]! + Math.hypot(p[0] - path[i - 1]![0], p[1] - path[i - 1]![1]) : 0], []);
  const first = POSTS[0]!;
  const [a, b] = [scene.at([first.x - STOP, -0.95, 0]), scene.at([first.x, -0.95, 0])];

  const svg = [
    scene.floor([0, -2], [16, 2]),
    `<path d="${path.filter((_, i) => i % 2 === 0).map((p, i) => `${i ? 'L' : 'M'}${p.map((n) => n.toFixed(1)).join(' ')}`).join('')}" fill="none" stroke="${WASH.path}" stroke-opacity=".5" stroke-width="1.5" stroke-dasharray="4 5"/>`,
    ...POSTS.map(board),
    trail('path', path.filter((_, i) => i % 2 === 0 || i === path.length - 1), WASH.path, 2.4),
    // the drone goes behind the posts that it passes on the left
    moving('behind', drone(pen, scene, { size: 1.15 })),
    ...POSTS.map(post),
    during([1, 2, 3], moving('sight', local.view([0, 0, 0], [[2, 1.1, 0.6], [2, -1.1, 0.6], [2, -1.1, -0.6], [2, 1.1, -0.6]], { opacity: 0.17 }))),
    moving('front', drone(pen, scene, { size: 1.15 })),
    during([3, 4], pen.measure(a, b, '1.56 m', { gap: 17 }), 0.3),
  ].join('');

  const W = 320;
  const H = 240;
  const focal = 554 / 2;
  const seen = (color: string) => {
    const at = (x: number, y: number): Point => [x * 100, y * 100];
    const board: Point[] = [at(-0.5, 1.26), at(0.5, 1.26), at(0.62, 1.42), at(-0.62, 1.42)];
    const stick: Point[] = [at(-0.05, HEIGHT - TALL), at(0.05, HEIGHT - TALL), at(0.05, 1.32), at(-0.05, 1.32)];
    return pen.fill(board, '#fff') + pen.wash(board, WASH.wood, 0.8) + pen.edges(board, { width: 1 }) + pen.fill(stick, color) + pen.edges(stick, { width: 1.2, over: 0, shake: 0.2 });
  };
  const bracket = (x: number) => pen.lines([[[x, H / 2 - 46], [x, H / 2 + 46]]], { width: 1.6, color: WASH.target });
  const camera = screen(
    pen,
    'slalom-camera',
    [W, H],
    [...POSTS].reverse().map((p, i) => moving(`post${POSTS.length - 1 - i}`, seen(p.color))).join('') + during([1, 2], bracket(W / 2 - 15) + bracket(W / 2 + 15)),
    [
      { name: 'post', track: 'which' },
      { name: 'distance', track: 'distance' },
      { name: 'does', track: 'says' },
    ],
    { column: 84 },
  );
  const depth = (m: Moment) => POSTS[m.post]!.x - m.at[0];

  return {
    panels: [
      { size: [648, 280], label: 'The four posts seen from the side, with the path that passes them on alternating sides', svg },
      { size: [W, screenHeight(H, 3)], label: 'What the front camera sees at the same moment, with the post getting wider as the drone comes closer', svg: camera },
    ],
    tracks: {
      behind: { kind: 'move', steps: every((m) => pose(scene.at(m.at), 1, 0, m.at[1] >= 0 ? 1 : 0)) },
      front: { kind: 'move', steps: every((m) => pose(scene.at(m.at), 1, 0, m.at[1] >= 0 ? 0 : 1)) },
      sight: { kind: 'move', steps: every((m) => pose(scene.at(m.at))) },
      path: { kind: 'draw', steps: every((m) => Number((lengths[moments.indexOf(m)]! / lengths.at(-1)!).toFixed(3))) },
      ...Object.fromEntries(POSTS.map((p, i) => [`post${i}`, { kind: 'move', steps: every((m) => {
        const d = p.x - m.at[0];
        if (d < 0.35) return pose([-900, 0], 1, 0, 0);
        return pose([W / 2 - ((p.y - m.at[1]) * focal) / d, H / 2], focal / d / 100);
      }) }])),
      which: { kind: 'text', steps: every((m) => POSTS[m.post]!.name) },
      distance: { kind: 'text', steps: every((m) => (depth(m) > 0.3 && Math.abs(m.at[1] - POSTS[m.post]!.y) < 1 ? `${depth(m).toFixed(2)} m, from its width` : 'out of the image')) },
      says: { kind: 'text', steps: every((m) => m.says) },
    },
    steps: [
      { title: 'Search.', text: 'It moves sideways until the color of the post appears.', seconds: 0 },
      { title: 'Center.', text: 'The column of the post in the image says how far to go.', seconds: 0 },
      { title: 'Approach.', text: 'The width of the post in pixels becomes a distance, and it stops at 1.56 m.', seconds: 0 },
      { title: 'Pass.', text: 'It goes to one side and then forward, by time.', seconds: 0 },
      { title: 'Change side.', text: 'The next post is passed on the other side, until the last one.', seconds: 0 },
    ].map((s, i) => ({ ...s, seconds: Number((steps[i]!.length * 0.1).toFixed(2)) })),
    still: 2.7,
  };
};
