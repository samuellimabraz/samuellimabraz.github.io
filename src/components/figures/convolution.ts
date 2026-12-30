/**
 * CafeDL, the fast convolution. It follows forward() and backward() of Conv2D.java: every window becomes a row, one matrix
 * multiplication gives all the outputs, and the same matrix gives the gradient. All the values are calculated here.
 */
import { along, between, type FigureData, mix, moving, pose } from '~/lib/ink/figure';
import { curve, during, label, Pen, type Point, WASH } from '~/lib/ink/pen';

/** a seven drawn by hand, 6 by 6 pixels */
const IMAGE = [
  [0, 0, 0, 0, 0, 0],
  [0, 1, 1, 1, 1, 0],
  [0, 0, 0, 0.3, 1, 0],
  [0, 0, 0.3, 1, 0.3, 0],
  [0, 0, 1, 0.3, 0, 0],
  [0, 0, 1, 0, 0, 0],
];
const K = 3;
const SIDE = IMAGE.length - K + 1;
const COUNT = SIDE * SIDE;
/** two filters, one for vertical edges and one for horizontal edges */
const FILTERS = [
  [-1, 0, 1, -1, 0, 1, -1, 0, 1],
  [-1, -1, -1, 0, 0, 0, 1, 1, 1],
];
export const PATCHES = Array.from({ length: COUNT }, (_, i) => {
  const [top, left] = [Math.floor(i / SIDE), i % SIDE];
  return Array.from({ length: K * K }, (_, j) => IMAGE[top + Math.floor(j / K)]![left + (j % K)]!);
});
export const OUTPUT = PATCHES.map((row) => FILTERS.map((f) => row.reduce((sum, v, j) => sum + v * f[j]!, 0)));

/** what the training would ask for in this example, the filters of Sobel */
const WANTED = [
  [-1, 0, 1, -2, 0, 2, -1, 0, 1],
  [-1, -2, -1, 0, 0, 0, 1, 2, 1],
];
export const ERROR = PATCHES.map((row, i) => WANTED.map((f, k) => OUTPUT[i]![k]! - row.reduce((sum, v, j) => sum + v * f[j]!, 0)));
/** the transposed patches times the error, as in backward() */
export const GRADIENT = Array.from({ length: K * K }, (_, j) => FILTERS.map((_, k) => PATCHES.reduce((sum, row, i) => sum + row[j]! * ERROR[i]![k]!, 0)));

const STEPS = 5;

export const convolutionFigure = (): FigureData => {
  const pen = new Pen(17);
  const strongest = (values: number[][]) => Math.max(...values.flat().map(Math.abs));

  const box = (x: number, y: number, w: number, h: number): Point[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  /** a table of values. Gray for the image, orange for positive and blue for negative */
  const cells = (values: number[][], [x, y]: Point, w: number, h: number, signed = 0) =>
    values
      .flatMap((row, r) =>
        row.map((v, c) => {
          const a = Math.abs(v) / (signed || 1);
          return a < 0.02 ? '' : `<rect x="${x + c * w}" y="${y + r * h}" width="${w}" height="${h}" fill="${signed ? (v > 0 ? WASH.target : WASH.camera) : '#3c4a42'}" opacity="${(0.12 + a * 0.72).toFixed(2)}"/>`;
        }),
      )
      .join('');
  const grid = (rows: number, columns: number, [x, y]: Point, w: number, h: number) =>
    pen.lines(
      [
        ...Array.from({ length: columns - 1 }, (_, i): Point[] => [[x + (i + 1) * w, y], [x + (i + 1) * w, y + rows * h]]),
        ...Array.from({ length: rows - 1 }, (_, i): Point[] => [[x, y + (i + 1) * h], [x + columns * w, y + (i + 1) * h]]),
      ],
      { width: 0.7, shake: 0.2, opacity: 0.4 },
    ) + pen.edges(box(x, y, columns * w, rows * h), { width: 1.6, shake: 0.4 });
  const paper = (x: number, y: number, w: number, h: number) => pen.fill(box(x, y, w, h), '#fff');

  // left, the image and its windows as rows
  const CELL = 32;
  const image: Point = [22, 104];
  const [RW, RH] = [23, 17.5];
  const rows: Point = [366, 58];
  const rowAt = (i: number) => rows[1] + i * RH;
  const windowAt = (i: number): Point => [image[0] + (i % SIDE) * CELL, image[1] + Math.floor(i / SIDE) * CELL];

  const left = [
    paper(image[0], image[1], 6 * CELL, 6 * CELL),
    cells(IMAGE, image, CELL, CELL),
    grid(6, 6, image, CELL, CELL),
    label([image[0] + 3 * CELL, image[1] - 16], 'image, 6 × 6', { anchor: 'middle' }),
    paper(rows[0], rows[1], 9 * RW, COUNT * RH),
    ...PATCHES.map((p, i) => moving(`row${i}`, cells([p], [rows[0], rowAt(i)], RW, RH))),
    grid(COUNT, 9, rows, RW, RH),
    label([rows[0] + 4.5 * RW, rows[1] - 16], 'patches, 16 × 9', { anchor: 'middle' }),
    during([1, 2], pen.arrow(curve([image[0] + 6 * CELL + 14, 196], [290, 164], [rows[0] - 14, 190]), { width: 1.5, shake: 0.15 }) + label([290, 160], 'unroll', { anchor: 'middle' })),
    label([595, 206], '×', { anchor: 'middle', name: 'value' }),
    during(5, label([rows[0] + 4.5 * RW, rows[1] + COUNT * RH + 26], 'the same rows, transposed', { anchor: 'middle' })),
    moving('window', pen.wash(box(0, 0, 3 * CELL, 3 * CELL), WASH.drone, 0.34) + pen.edges(box(0, 0, 3 * CELL, 3 * CELL), { width: 2.6, color: WASH.target })),
    moving('fly', cells([PATCHES[0]!], [0, 0], RW, RH)),
    moving('line', pen.edges(box(-2, -1, 9 * RW + 4, RH + 2), { width: 2.4, color: WASH.target })),
  ].join('');

  // right, the filters, the product and the two maps
  const [FW, FH] = [21, 21];
  const weights: Point = [16, 112];
  const result: Point = [120, 58];
  const MAP = 27;
  const maps: Point[] = [[227, 60], [227, 224]];
  const turned = Array.from({ length: 9 }, (_, j) => FILTERS.map((f) => f[j]!));
  const right = [
    paper(weights[0], weights[1], 2 * FW, 9 * FH),
    during([1, 2, 3, 4], cells(turned, weights, FW, FH, 1)),
    during(5, cells(GRADIENT, weights, FW, FH, strongest(GRADIENT))),
    grid(9, 2, weights, FW, FH),
    label([weights[0] + FW, weights[1] - 34], 'filters', { anchor: 'middle' }),
    label([weights[0] + FW, weights[1] - 15], '9 × 2', { anchor: 'middle' }),
    paper(result[0], result[1], 2 * RW, COUNT * RH),
    ...OUTPUT.map((o, i) => moving(`out${i}`, cells([o], [result[0], rowAt(i)], RW, RH, strongest(OUTPUT)))),
    during(5, cells(ERROR, result, RW, RH, strongest(ERROR))),
    grid(COUNT, 2, result, RW, RH),
    label([result[0] + RW, result[1] - 16], '16 × 2', { anchor: 'middle' }),
    during([3, 4], pen.lines([[[80, 196], [98, 196]], [[80, 204], [98, 204]]], { width: 1.8, shake: 0.2 })),
    ...maps.map((m, f) => {
      const folded = (all: number[][]) => Array.from({ length: SIDE }, (_, r) => Array.from({ length: SIDE }, (_, c) => all[r * SIDE + c]![f]!));
      return (
        paper(m[0], m[1], SIDE * MAP, SIDE * MAP) +
        during(4, cells(folded(OUTPUT), m, MAP, MAP, strongest(OUTPUT))) +
        during(5, cells(folded(ERROR), m, MAP, MAP, strongest(ERROR))) +
        grid(SIDE, SIDE, m, MAP, MAP) +
        label([m[0] + 2 * MAP, m[1] + SIDE * MAP + 21], f ? 'horizontal edges' : 'vertical edges', { anchor: 'middle' })
      );
    }),
    during(4, maps.map((m) => pen.arrow([[result[0] + 2 * RW + 12, m[1] + 54], [m[0] - 12, m[1] + 54]], { width: 1.5 })).join('')),
    during(
      5,
      maps.map((m) => pen.arrow([[m[0] - 10, m[1] + 54], [result[0] + 2 * RW + 14, m[1] + 54]], { width: 2, color: WASH.hose })).join('') +
        pen.arrow([[result[0] - 10, 200], [weights[0] + 2 * FW + 12, 200]], { width: 2, color: WASH.hose }) +
        label([maps[0]![0] + 2 * MAP, maps[0]![1] - 16], 'error', { anchor: 'middle', color: WASH.hose }) +
        label([weights[0] - 4, weights[1] + 9 * FH + 28], 'gradient', { color: WASH.hose }),
    ),
    moving('out', pen.edges(box(-2, -1, 2 * RW + 4, RH + 2), { width: 2.4, color: WASH.target })),
  ].join('');

  /** which window is being used at each moment, and what is already done */
  const index = (step: number, t: number) => (step === 0 ? 0 : step === 1 || step === 2 ? Math.min(COUNT - 1, Math.floor(t * COUNT)) : COUNT - 1);
  const cut = (step: number, i: number, t: number) => (step === 0 ? i === 0 && t > 0.72 : step === 1 ? i <= index(1, t) : true);
  const multiplied = (step: number, i: number, t: number) => step === 3 || (step === 2 && i <= index(2, t));
  const N = 32;
  /** the first window goes to its row */
  const travel = (t: number) => {
    const k = between(t, 0.25, 0.72);
    return pose([mix(image[0], rows[0], k), mix(image[1] + CELL, rows[1], k)], 1, 0, t > 0.2 ? 1 : 0);
  };
  const shown = (test: (step: number, i: number, t: number) => boolean, i: number) => along(STEPS, N, (s, t) => pose([0, 0], 1, 0, test(s, i, t) ? 1 : 0));

  return {
    panels: [
      { size: [606, 380], label: 'A small image on the left, and on the right a table where each row is one window of the image', svg: left },
      { size: [352, 380], label: 'The filters, the result of the multiplication and the two maps made from it', svg: right },
    ],
    tracks: {
      window: { kind: 'move', steps: along(STEPS, N, (s, t) => pose(windowAt(index(s, t)), 1, 0, s < 2 ? 1 : 0)) },
      line: { kind: 'move', steps: along(STEPS, N, (s, t) => (s ? pose([rows[0], rowAt(index(s, t))], 1, 0, s < 3 ? 1 : 0) : travel(t))) },
      fly: { kind: 'move', steps: along(STEPS, N, (s, t) => (s ? pose([rows[0], rows[1]], 1, 0, 0) : travel(t))) },
      out: { kind: 'move', steps: along(STEPS, N, (s, t) => pose([result[0], rowAt(index(s, t))], 1, 0, s === 2 ? 1 : 0)) },
      ...Object.fromEntries(PATCHES.flatMap((_, i) => [[`row${i}`, { kind: 'move', steps: shown(cut, i) }], [`out${i}`, { kind: 'move', steps: shown(multiplied, i) }]])),
    },
    steps: [
      { title: 'Take a window.', text: 'The 9 pixels under the filter are written as one row.', seconds: 3 },
      { title: 'Take them all.', text: 'The 16 windows of the image become a table with 16 rows.', seconds: 4.5 },
      { title: 'Multiply once.', text: 'One matrix multiplication applies every filter to every window.', seconds: 4.5 },
      { title: 'Fold.', text: 'Each column goes back to the shape of an image, with one map for each filter.', seconds: 3 },
      { title: 'Go back.', text: 'In training, the same table transposed and multiplied by the error gives the gradient of the filters.', seconds: 4 },
    ],
    still: 3.9,
    note: 'The values are calculated, with orange for positive and blue for negative. In the last step the filters should become the ones of Sobel.',
  };
};
