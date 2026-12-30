/** drawing in three dimensions with parallel lines, in meters, as on a drafting table */
import { closed, INK, type Pen, type Point, type Stroke, WASH } from './pen';

export type Place = [x: number, y: number, z: number];
/** the plastic of the hook */
export const YELLOW = '#f0b400';

export class Space {
  readonly turn: [number, number];
  readonly tilt: [number, number];

  /** "around" and "above" are where the viewer stands, in degrees. "zero" is where the point 0 0 0 falls on the paper */
  constructor(
    readonly pen: Pen,
    readonly around: number,
    readonly above: number,
    readonly scale: number,
    readonly zero: Point,
  ) {
    const rad = Math.PI / 180;
    this.turn = [Math.cos(around * rad), Math.sin(around * rad)];
    this.tilt = [Math.cos(above * rad), Math.sin(above * rad)];
  }

  at([x, y, z]: Place): Point {
    const across = x * this.turn[0] + y * this.turn[1];
    const away = -x * this.turn[1] + y * this.turn[0];
    return [this.zero[0] + across * this.scale, this.zero[1] - (away * this.tilt[1] + z * this.tilt[0]) * this.scale];
  }

  all(places: Place[]): Point[] {
    return places.map((p) => this.at(p));
  }

  line(places: Place[], stroke?: Stroke) {
    return this.pen.line(this.all(places), stroke);
  }

  lines(all: Place[][], stroke?: Stroke) {
    return this.pen.lines(
      all.map((l) => this.all(l)),
      stroke,
    );
  }

  /** a face of paper with ink around it, and a wash when the color means something */
  face(places: Place[], { wash, opacity = 0.35, paper = 1, ...stroke }: Stroke & { wash?: string; paper?: number } = {}) {
    const p = this.all(places);
    return this.pen.fill(p, WASH.paper, paper) + (wash ? this.pen.wash(p, wash, opacity) : '') + this.pen.edges(p, stroke);
  }

  /** the faces of a box that can be seen from here, the far ones first */
  box([x, y, z]: Place, [w, l, h]: Place, { wash, opacity = 0.32, ...stroke }: Stroke & { wash?: string } = {}) {
    const [a, b, c, d]: Point[] = [[x, y], [x + w, y], [x + w, y + l], [x, y + l]];
    const wall = (p: Point, q: Point): Place[] => [[...p, z], [...q, z], [...q, z + h], [...p, z + h]];
    const front = this.turn[0] > 0 ? wall(a!, b!) : wall(d!, c!);
    const side = this.turn[1] > 0 ? wall(d!, a!) : wall(b!, c!);
    const top: Place[] = [a!, b!, c!, d!].map((p) => [...p, z + h]);
    return this.face(side, { wash: wash ?? WASH.shade, opacity: wash ? opacity * 1.45 : 0.22, ...stroke }) + this.face(front, { wash, opacity, ...stroke }) + this.face(top, { wash, opacity: opacity * 0.55, ...stroke });
  }

  ring([x, y, z]: Place, radius: number, count = 26): Place[] {
    return Array.from({ length: count + 1 }, (_, i) => {
      const a = (i / count) * Math.PI * 2;
      return [x + Math.cos(a) * radius, y + Math.sin(a) * radius, z];
    });
  }

  /** a ball, with its shade on the lower right */
  ball(center: Place, radius: number, color: string) {
    const [x, y] = this.at(center);
    const r = radius * this.scale;
    const circle = (cx: number, cy: number, s: number): Point[] => Array.from({ length: 25 }, (_, i) => [cx + Math.cos((i / 24) * 6.2832) * s, cy + Math.sin((i / 24) * 6.2832) * s]);
    const shade: Point[] = [
      ...Array.from({ length: 13 }, (_, i): Point => [x + Math.cos(-0.7 + i * 0.22) * r, y + Math.sin(-0.7 + i * 0.22) * r]),
      ...Array.from({ length: 13 }, (_, i): Point => [x + Math.cos(1.94 - i * 0.22) * r * 0.62 + r * 0.12, y + Math.sin(1.94 - i * 0.22) * r * 0.62 + r * 0.12]),
    ];
    return `<path d="${closed(circle(x, y, r))}" fill="${color}" opacity=".88"/><path d="${closed(shade)}" fill="${INK}" opacity=".2"/>${this.pen.line(circle(x, y, r), { width: 1.5, shake: 0.15 })}`;
  }

  /** light lines on the floor, one for each meter */
  floor([x0, y0]: Point, [x1, y1]: Point, step = 1) {
    const lines: Place[][] = [];
    for (let x = x0; x <= x1 + 1e-6; x += step) lines.push([[x, y0, 0], [x, y1, 0]]);
    for (let y = y0; y <= y1 + 1e-6; y += step) lines.push([[x0, y, 0], [x1, y, 0]]);
    const d = lines.map((l) => this.all(l).map((p, i) => `${i ? 'L' : 'M'}${p.map((n) => n.toFixed(1)).join(' ')}`).join('')).join('');
    return `<path d="${d}" fill="none" stroke="${INK}" stroke-opacity=".13" stroke-width=".9"/>`;
  }

  /** what a camera at "eye" sees on the floor at height "z" */
  view(eye: Place, corners: Place[], { color = WASH.camera as string, opacity = 0.26 } = {}) {
    const floor = this.all(corners);
    return this.pen.wash(floor, color, opacity) + this.pen.edges(floor, { width: 1.2, color, over: 3 }) + this.lines(corners.map((c) => [eye, c]), { width: 0.9, color, opacity: 0.7, shake: 0.2 });
  }
}

export interface DroneLook {
  /** where the front points, in degrees */
  heading?: number;
  /** larger than in real life, when the scene is very wide */
  size?: number;
  hook?: boolean;
  /** color of the mounts of the motors */
  accent?: string;
  /** color of the arms */
  frame?: string;
  /** color of the body */
  shell?: string;
}

/** the hook of 2026 seen from its side, in meters. It is a ring of 24 cm with an opening of 9 cm below, for the hose */
export const HOOK: Point[] = [[-0.045, -0.072], [-0.045, -0.1], [-0.106, -0.098], [-0.12, -0.06], [-0.092, -0.028], [-0.045, -0.01], [0, -0.005], [0.045, -0.01], [0.092, -0.028], [0.12, -0.06], [0.106, -0.098], [0.045, -0.1], [0.045, -0.072]];
/** where the drone carries it, under the body and to the left */
export const HOOK_PLACE: Place = [0, 0.06, -0.065];

export const hangingHook = (pen: Pen, scene: Space, heading: number, [x, y, z]: Place = [0, 0, 0]) => {
  const h = (heading * Math.PI) / 180;
  const p = scene.all(HOOK.map(([along, up]) => [(x + along) * Math.cos(h) - y * Math.sin(h), (x + along) * Math.sin(h) + y * Math.cos(h), z + up]));
  const width = Math.max(2.4, 0.016 * scene.scale);
  return pen.line(p, { width: width + 2, shake: 0 }) + pen.line(p, { width, color: YELLOW, shake: 0 });
};

/**
 * The quadrotors of the team, from the photos. A stack of plates with the computer on top, four arms, two blades on each
 * motor and long legs. It is drawn around 0 0, which is the middle of the body, so moving it is a simple translation.
 */
export const drone = (pen: Pen, scene: Space, { heading = 0, size = 1, hook = false, accent = WASH.drone, frame = INK, shell = '#2a332e' }: DroneLook = {}) => {
  const s = new Space(pen, scene.around, scene.above, scene.scale * size, [0, 0]);
  const h = (heading * Math.PI) / 180;
  const spin = ([x, y, z]: Place): Place => [x * Math.cos(h) - y * Math.sin(h), x * Math.sin(h) + y * Math.cos(h), z];
  const depth = ([x, y]: Place) => -x * s.turn[1] + y * s.turn[0];
  const arms = ([[1, 1], [1, -1], [-1, 1], [-1, -1]] as const).map(([a, b]) => ({ in: spin([a * 0.07, b * 0.06, 0]), out: spin([a * 0.25, b * 0.25, 0.01]), leg: spin([a * 0.17, b * 0.15, -0.36]), hip: spin([a * 0.08, b * 0.07, -0.04]), a, b })).sort((p, q) => depth(q.out) - depth(p.out));

  const arm = ({ in: from, out }: (typeof arms)[number]) => {
    const [a, b] = s.all([from, out]);
    const thick = Math.max(3.4, 0.045 * s.scale);
    const [x, y] = b!;
    const up = s.at([out[0], out[1], 0.085]);
    const blades = s.ring([out[0], out[1], 0.09], 0.165, 22);
    const turned = pen.between(0, 3);
    const blade: Place[] = [-1, 1].map((e) => [out[0] + Math.cos(turned) * 0.165 * e, out[1] + Math.sin(turned) * 0.165 * e, 0.09]);
    return (
      pen.line([a!, b!], { width: frame === INK ? thick : thick + 2.4, shake: 0 }) +
      (frame === INK ? '' : pen.line([a!, b!], { width: thick, shake: 0, color: frame })) +
      `<path d="M${x.toFixed(1)} ${(y + 2).toFixed(1)}L${up.map((n) => n.toFixed(1)).join(' ')}" stroke="${accent}" stroke-width="${(thick * 1.35).toFixed(1)}"/>` +
      `<path d="M${x.toFixed(1)} ${(y + 2).toFixed(1)}L${up.map((n) => n.toFixed(1)).join(' ')}" stroke="${INK}" stroke-width="${(thick * 1.35).toFixed(1)}" stroke-dasharray="1.2 50"/>` +
      pen.fill(s.all(blades), WASH.shade, 0.2) +
      pen.line(s.all(blades), { width: 0.8, shake: 0.2, opacity: 0.65 }) +
      pen.line(s.all(blade), { width: 1.9, shake: 0.1 })
    );
  };
  const leg = (p: (typeof arms)[number]) => s.line([p.hip, p.leg], { width: Math.max(1.8, 0.022 * s.scale), shake: 0.1 });
  const plate = (z: number, w: number, l: number, t: number, color: string, opacity: number) => {
    const corners = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => spin([a * w, b * l, z]));
    const low = s.all(corners);
    const high = s.all(corners.map(([x, y]) => [x, y, z + t]));
    const outline = hull([...low, ...high]);
    return pen.fill(outline, color, 1) + pen.fill(high, '#fff', opacity) + pen.edges(high, { width: 0.9, over: 0.6, shake: 0.2 }) + pen.edges(outline, { width: 1.3, over: 0.8, shake: 0.2 });
  };
  const under = hook ? hangingHook(pen, s, heading, HOOK_PLACE) : '';
  const far = arms.slice(0, 2);
  const near = arms.slice(2);
  return far.map(leg).join('') + far.map(arm).join('') + under + plate(-0.05, 0.1, 0.085, 0.045, shell, 0.24) + plate(0.0, 0.085, 0.07, 0.07, shell, 0.18) + near.map(leg).join('') + near.map(arm).join('') + plate(0.085, 0.05, 0.045, 0.03, accent, 0.3);
};

/** the outer contour of a group of points */
const hull = (points: Point[]): Point[] => {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const q of list) {
      while (out.length > 1 && cross(out.at(-2)!, out.at(-1)!, q) <= 0) out.pop();
      out.push(q);
    }
    return out.slice(0, -1);
  };
  return [...half(p), ...half(p.reverse())];
};
