/**
 * A figure is one or two drawings and a list of steps. Everything that moves is calculated at build time, as a "track" of
 * positions for each step, and scripts/figure.ts only plays the tracks. Without JavaScript the figure is a complete still.
 */
import type { Point } from './pen';

/** x, y, scale, turn in degrees and opacity. The values left out are 1, 0 and 1 */
export type Pose = [x: number, y: number, scale?: number, turn?: number, opacity?: number];
export type Track =
  /** moves the element */
  | { kind: 'move'; steps: Pose[][] }
  /** draws a line up to this part of it, from 0 to 1 */
  | { kind: 'draw'; steps: number[][] }
  /** changes the shape of a line. Each sample is a list of x, y, x, y and always has the same length */
  | { kind: 'path'; steps: number[][][] }
  /** writes a value that changes */
  | { kind: 'text'; steps: string[][] };

export interface Panel {
  /** width and height of the drawing */
  size: [number, number];
  label: string;
  svg: string;
}
export interface FigureData {
  panels: [Panel, Panel?];
  tracks: Record<string, Track>;
  steps: { title: string; text: string; seconds: number }[];
  /** the moment shown in the still, in steps. 2.5 is the middle of the third step */
  still: number;
  note?: string;
}

const cut = (n: number, digits = 1) => Number(n.toFixed(digits));
export const pose = ([x, y]: Point, scale = 1, turn = 0, opacity = 1): Pose => {
  const p: Pose = [cut(x), cut(y), cut(scale, 3), cut(turn), cut(opacity, 2)];
  while (p.length > 2 && p.at(-1) === [0, 0, 1, 0, 1][p.length - 1]) p.pop();
  return p;
};

export const transform = ([x, y, scale = 1, turn = 0]: Pose) => `translate(${x} ${y})${turn ? ` rotate(${turn})` : ''}${scale === 1 ? '' : ` scale(${scale})`}`;

/** the path data of a list of x, y, x, y */
export const shape = (n: ArrayLike<number>) => {
  let d = '';
  for (let i = 0; i < n.length; i += 2) d += `${i ? 'L' : 'M'}${Math.round(n[i]! * 10) / 10} ${Math.round(n[i + 1]! * 10) / 10}`;
  return d;
};

/** calculates something along the figure, "count" times in each step */
export const along = <T>(steps: number, count: number, value: (step: number, part: number) => T): T[][] =>
  Array.from({ length: steps }, (_, step) => Array.from({ length: count + 1 }, (_, i) => value(step, i / count)));

/** the sample of a track at one moment */
export const sample = <T>(steps: T[][], time: number): T => {
  const step = Math.min(steps.length - 1, Math.floor(time));
  const list = steps[step]!;
  return list[Math.round((time - step) * (list.length - 1))]!;
};

export const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
/** from 0 to 1 while "t" goes from "a" to "b" */
export const between = (t: number, a: number, b: number) => ease(Math.min(1, Math.max(0, (t - a) / (b - a))));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** an element that follows a track */
export const moving = (track: string, content: string) => `<g data-track="${track}">${content}</g>`;
/** a plain line that a track draws little by little. The ink of this one has a constant width */
export const trail = (track: string, points: Point[], color: string, width = 2.4) => {
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${p.map((n) => cut(n)).join(' ')}`).join('');
  return `<path data-track="${track}" d="${d}" pathLength="1" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 1"/>`;
};
