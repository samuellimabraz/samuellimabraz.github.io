/**
 * Ink on paper. Every line of the figures is a filled shape whose width changes along the way, like a real pen, and every
 * color is a wash with an uneven edge. The random numbers come from a seed, so a figure is the same in every build.
 */
export type Point = [x: number, y: number];

export const INK = '#1d2622';
/** the washes. Each color means the same thing in every figure */
export const WASH = {
  drone: '#e9b72c',
  target: '#e2711a',
  hose: '#c0392b',
  camera: '#4f90bd',
  path: '#2f6b48',
  wood: '#c9a77c',
  shade: '#8b958c',
  paper: '#ffffff',
} as const;

const round = (n: number) => String(Math.round(n * 10) / 10).replace(/^(-?)0\./, '$1.');

/** numbers from 0 to 1 that repeat for the same seed */
export const randomFrom = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** the same line with points at regular distances */
export const resample = (points: Point[], step: number): Point[] => {
  const out: Point[] = [points[0]!];
  const total = points.slice(1).reduce((sum, p, i) => sum + distance(points[i]!, p), 0);
  const count = Math.max(1, Math.round(total / step));
  let segment = 0;
  let walked = 0;
  for (let i = 1; i < count; i++) {
    const goal = (total * i) / count;
    while (segment < points.length - 2 && walked + distance(points[segment]!, points[segment + 1]!) < goal) {
      walked += distance(points[segment]!, points[segment + 1]!);
      segment++;
    }
    const [a, b] = [points[segment]!, points[segment + 1]!];
    const f = Math.min(1, (goal - walked) / (distance(a, b) || 1));
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  out.push(points.at(-1)!);
  return out;
};

export interface Stroke {
  width?: number;
  color?: string;
  opacity?: number;
  /** how much the hand trembles, in pixels */
  shake?: number;
  /** how far the pen goes past the ends */
  over?: number;
  /** length of the dashes, for hidden or imagined lines */
  dash?: number;
}

export class Pen {
  private readonly random: () => number;

  constructor(seed: number) {
    this.random = randomFrom(seed);
  }

  between(a: number, b: number) {
    return a + (b - a) * this.random();
  }

  /** the outline of one stroke, as path data */
  private shape(points: Point[], { width = 1.5, shake = 0.55, over = 0 }: Stroke): string {
    const line = [...points];
    if (over) {
      const push = (a: Point, b: Point): Point => {
        const d = distance(a, b) || 1;
        const by = over * this.between(0.4, 1.2);
        return [a[0] + ((a[0] - b[0]) / d) * by, a[1] + ((a[1] - b[1]) / d) * by];
      };
      line[0] = push(points[0]!, points[1]!);
      line[line.length - 1] = push(points.at(-1)!, points.at(-2)!);
    }
    const length = line.slice(1).reduce((sum, q, i) => sum + distance(line[i]!, q), 0);
    // small curves need more points to stay round
    const p = resample(line, points.length > 2 ? Math.min(7, Math.max(2, length / 26)) : 19);
    const n = p.length - 1;
    const phase = this.between(0, 6.3);
    const wave = this.between(0.5, 0.9);
    const left: Point[] = [];
    const right: Point[] = [];
    p.forEach(([x, y], i) => {
      const a = p[Math.max(0, i - 1)]!;
      const b = p[Math.min(n, i + 1)]!;
      const d = distance(a, b) || 1;
      const normal: Point = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d];
      const t = i / n;
      const off = Math.sin(phase + i * wave) * shake + this.between(-0.18, 0.18) * shake;
      // the pen lands, presses and lifts. A thick marker keeps its width
      const press = width > 4.2 ? 1 + this.between(-0.04, 0.04) : 0.62 + 0.38 * Math.min(1, Math.min(t, 1 - t) * 5) + this.between(-0.1, 0.1);
      const half = (width * press) / 2;
      left.push([x + normal[0] * (off + half), y + normal[1] * (off + half)]);
      right.push([x + normal[0] * (off - half), y + normal[1] * (off - half)]);
    });
    return closed([...left, ...right.reverse()]);
  }

  line(points: Point[], stroke: Stroke = {}): string {
    const { color = INK, opacity = 1, dash } = stroke;
    let d = '';
    if (dash) {
      const p = resample(points, dash);
      for (let i = 0; i < p.length - 1; i += 2) d += this.shape([p[i]!, p[i + 1]!], stroke);
    } else d = this.shape(points, stroke);
    return `<path d="${d}" fill="${color}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
  }

  /** many strokes with the same ink in one path, to keep the page small */
  lines(all: Point[][], stroke: Stroke = {}): string {
    const { color = INK, opacity = 1 } = stroke;
    return `<path d="${all.map((l) => this.shape(l, stroke)).join('')}" fill="${color}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
  }

  /** a closed shape drawn edge by edge, with corners that cross a little */
  edges(points: Point[], stroke: Stroke = {}): string {
    return this.lines(
      points.map((p, i) => [p, points[(i + 1) % points.length]!]),
      { over: 1.6, ...stroke },
    );
  }

  /** flat color, for the paper that hides what is behind */
  fill(points: Point[], color: string = WASH.paper, opacity = 1): string {
    return `<path d="${closed(points)}" fill="${color}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
  }

  /** watercolor. Two layers with different edges, so the color is darker where they meet */
  wash(points: Point[], color: string, opacity = 0.3): string {
    const around = [...points, points[0]!].slice(1).reduce((sum, q, i) => sum + distance(points[i]!, q), 0);
    const size = Math.min(1, around / 160);
    const layer = (rough: number) => {
      const by = rough * size;
      const p = resample([...points, points[0]!], Math.min(24, around / 16)).slice(0, -1);
      return closed(p.map(([x, y]): Point => [x + this.between(-by, by), y + this.between(-by, by)]));
    };
    return `<g fill="${color}"><path d="${layer(1.1)}" opacity="${round(opacity * 0.62)}"/><path d="${layer(2.4)}" opacity="${round(opacity * 0.5)}"/></g>`;
  }

  /** an open arrow head */
  tip(at: Point, from: Point, stroke: Stroke = {}): string {
    const a = Math.atan2(at[1] - from[1], at[0] - from[0]);
    const size = 5.5 + (stroke.width ?? 1.5) * 1.8;
    const wing = (turn: number): Point => [at[0] - Math.cos(a + turn) * size, at[1] - Math.sin(a + turn) * size];
    return this.lines([[wing(0.42), at], [wing(-0.42), at]], stroke);
  }

  arrow(points: Point[], stroke: Stroke = {}): string {
    return this.line(points, stroke) + this.tip(points.at(-1)!, points.at(-2)!, { ...stroke, dash: undefined });
  }

  /** a measure between two points, with its value */
  measure(a: Point, b: Point, text: string, { side = 1, gap = 15, anchor = 'middle' as Anchor, color = INK } = {}): string {
    const d = distance(a, b) || 1;
    const n: Point = [(-(b[1] - a[1]) / d) * side, ((b[0] - a[0]) / d) * side];
    const tick = ([x, y]: Point): Point[] => [
      [x - n[0] * 5, y - n[1] * 5],
      [x + n[0] * 5, y + n[1] * 5],
    ];
    const middle: Point = [(a[0] + b[0]) / 2 + n[0] * gap, (a[1] + b[1]) / 2 + n[1] * gap + 5];
    return this.lines([[a, b], tick(a), tick(b)], { width: 1.1, shake: 0.35, color }) + label(middle, text, { anchor, color });
  }

  /** a note with a curved line to the thing it names */
  note(at: Point, to: Point, text: string, { anchor = 'start' as Anchor, bend = 0.18, from = undefined as Point | undefined } = {}): string {
    const start: Point = from ?? [at[0] + (anchor === 'start' ? -5 : anchor === 'end' ? 5 : 0), at[1] - 5];
    const middle: Point = [(start[0] + to[0]) / 2 - (to[1] - start[1]) * bend, (start[1] + to[1]) / 2 + (to[0] - start[0]) * bend];
    return this.line(curve(start, middle, to), { width: 1, shake: 0.2, opacity: 0.75 }) + `<circle cx="${round(to[0])}" cy="${round(to[1])}" r="2.1" fill="${INK}"/>` + label(at, text, { anchor });
  }
}

export type Anchor = 'start' | 'middle' | 'end';

export const closed = (points: Point[]) => {
  let [x, y] = points[0]!;
  let d = `M${round(x)} ${round(y)}l`;
  // small steps from one point to the next take less space than full positions
  [x, y] = [Number(round(x)), Number(round(y))];
  d += points
    .slice(1)
    .map(([a, b]) => {
      const [dx, dy] = [round(a - x), round(b - y)];
      x += Number(dx);
      y += Number(dy);
      return `${dx}${dy.startsWith('-') ? '' : ' '}${dy}`;
    })
    .join(' ');
  return `${d}z`;
};

/** points of a curve that bends toward the middle one */
export const curve = (a: Point, b: Point, c: Point, count = 14): Point[] =>
  Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count;
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]];
  });

export const label = ([x, y]: Point, text: string, { anchor = 'start' as Anchor, color = INK, name = '', track = '' } = {}) =>
  `<text x="${round(x)}" y="${round(y)}"${anchor === 'start' ? '' : ` text-anchor="${anchor}"`}${color === INK ? '' : ` fill="${color}"`}${name ? ` class="${name}"` : ''}${track ? ` data-track="${track}"` : ''}>${text}</text>`;

/** a group shown only, or stronger, in some steps of the figure. Steps count from 1 */
export const during = (steps: number | number[], content: string, off = 0) => `<g data-in="${[steps].flat().join(' ')}"${off ? ` data-off="${off}"` : ''}>${content}</g>`;
