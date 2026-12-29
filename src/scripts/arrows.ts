/** draws the arrows of the box diagrams. They are measured from the boxes, so the same diagram can stand up on a phone */
interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
type Arrow = [from: string, to: string, kind?: 'back'];

const draw = (flow: HTMLElement) => {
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

  svg.innerHTML = pairs
    .map(([a, b, kind]) => {
      let line: string;
      let tip: [number, number];
      let turn: number;
      if (kind === 'back' && vertical) {
        const x = outer.width - 5;
        line = `M${a.x + a.w} ${a.y + a.h / 2}H${x}V${b.y + b.h / 2}H${b.x + b.w + 9}`;
        tip = [b.x + b.w + 2, b.y + b.h / 2];
        turn = 180;
      } else if (kind === 'back') {
        const y = Math.max(...[...flow.querySelectorAll('[data-box]')].map(rect).map((r) => r.y + r.h)) + 17;
        line = `M${a.x + a.w / 2} ${a.y + a.h}V${y}H${b.x + b.w / 2}V${b.y + b.h + 9}`;
        tip = [b.x + b.w / 2, b.y + b.h + 2];
        turn = -90;
      } else if (vertical) {
        tip = [b.x + b.w / 2, b.y - 2];
        line = `M${a.x + a.w / 2} ${a.y + a.h}L${tip[0]} ${tip[1] - 7}`;
        turn = 90;
      } else {
        const x = a.x + a.w;
        const y = a.y + a.h / 2;
        tip = [b.x - 2, b.y + b.h / 2];
        const middle = (tip[0] - x) / 2;
        line = `M${x} ${y}C${x + middle} ${y} ${tip[0] - middle} ${tip[1]} ${tip[0] - 7} ${tip[1]}`;
        turn = 0;
      }
      return `<path d="${line}"/><path class="tip" d="M0 0L-10 -5V5Z" transform="translate(${tip}) rotate(${turn})"/>`;
    })
    .join('');
};

for (const flow of document.querySelectorAll<HTMLElement>('.flow')) {
  new ResizeObserver(() => draw(flow)).observe(flow);
  void document.fonts.ready.then(() => draw(flow));
}
