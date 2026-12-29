import { curve, INK, Pen, type Point } from '~/lib/ink/pen';

/** draws the box diagrams in ink. Everything is measured from the boxes, so the same diagram can stand up on a phone */
interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
type Arrow = [from: string, to: string, kind?: 'back'];

const corners = ({ x, y, w, h }: Rect): Point[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

const draw = (flow: HTMLElement) => {
  // the same seed every time, so the lines do not change while the window is resized
  const pen = new Pen(flow.dataset.arrows!.length);
  const svg = flow.querySelector<SVGSVGElement>('.arrows')!;
  const arrows = JSON.parse(flow.dataset.arrows!) as Arrow[];
  const outer = flow.getBoundingClientRect();
  const rect = (e: Element): Rect => {
    const r = e.getBoundingClientRect();
    return { x: r.left - outer.left, y: r.top - outer.top, w: r.width, h: r.height };
  };
  const box = (id: string) => rect(flow.querySelector(`[data-box="${id}"]`)!);
  const vertical = getComputedStyle(flow).flexDirection === 'column';
  const columns = [...flow.querySelectorAll('.column')].map(rect);

  const pairs: [Rect, Rect, 'back' | undefined][] = vertical
    ? // stacked on a phone, one arrow goes from each group of boxes to the next one
      [...columns.slice(0, -1).map((c, i): [Rect, Rect, undefined] => [c, columns[i + 1]!, undefined]), ...arrows.filter((a) => a[2]).map((a): [Rect, Rect, 'back'] => [box(a[0]), box(a[1]), 'back'])]
    : arrows.map((a) => [box(a[0]), box(a[1]), a[2]]);

  const boxes = [...flow.querySelectorAll<HTMLElement>('.box')].map((e) => {
    const edge = corners(rect(e));
    return pen.fill(edge, getComputedStyle(e).getPropertyValue('--fill')) + pen.edges(edge, { width: 1.5, over: 2.6 });
  });
  const groups = [...flow.querySelectorAll<HTMLElement>('.group')].map((e) => pen.edges(corners(rect(e)), { width: 1.1, over: 4, opacity: 0.55 }));

  const ink = { width: 1.7, shake: 0.18, color: INK };
  /** an arrow and the point where it ends */
  const arrow = (points: Point[], before = '') => `<g class="arrow" data-end="${points.at(-1)!.map(Math.round).join(' ')}">${before}${pen.arrow(points, ink)}</g>`;
  const lines = pairs.map(([a, b, kind]) => {
    if (kind === 'back' && vertical) {
      const x = outer.width - 7;
      const [from, to] = [a.y + a.h / 2, b.y + b.h / 2];
      return arrow([[x, to], [b.x + b.w + 4, to]], pen.lines([[[a.x + a.w, from], [x, from]], [[x, from], [x, to]]], { ...ink, over: 1 }));
    }
    if (kind === 'back') {
      const y = Math.max(...[...flow.querySelectorAll('[data-box]')].map(rect).map((r) => r.y + r.h)) + 17;
      const [from, to] = [a.x + a.w / 2, b.x + b.w / 2];
      return arrow([[to, y], [to, b.y + b.h + 4]], pen.lines([[[from, a.y + a.h], [from, y]], [[from, y], [to, y]]], { ...ink, over: 1 }));
    }
    if (vertical) return arrow([[a.x + a.w / 2, a.y + a.h + 2], [b.x + b.w / 2, b.y - 4]]);
    const start: Point = [a.x + a.w + 3, a.y + a.h / 2];
    const end: Point = [b.x - 5, b.y + b.h / 2];
    if (Math.abs(end[1] - start[1]) < 3) return arrow([start, end]);
    // an S made of two curves
    const middle: Point = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
    return arrow([...curve(start, [middle[0], start[1]], middle, 7), ...curve(middle, [middle[0], end[1]], end, 7).slice(1)]);
  });
  svg.innerHTML = [...groups, ...boxes, ...lines].join('');
  flow.classList.add('is-drawn');
};

for (const flow of document.querySelectorAll<HTMLElement>('.flow')) {
  new ResizeObserver(() => draw(flow)).observe(flow);
  void document.fonts.ready.then(() => draw(flow));
}
