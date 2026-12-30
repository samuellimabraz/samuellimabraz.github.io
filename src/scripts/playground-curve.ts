/** the error after each pass, on a scale where each line is ten times less than the one above */
export interface History {
  train: number[];
  test: number[];
}

const LEFT = 44;
const BOTTOM = 24;
const TOP = 8;
const RIGHT = 8;
const LOWEST = -4;
const listening = new WeakSet<Element>();
/** what each chart shows, so the pointer can read it */
const shown = new WeakMap<Element, { now: History; before: History | null; passes: number }>();

const write = (figure: HTMLElement, pass?: number) => {
  const { now, before } = shown.get(figure)!;
  const at = (list: number[] | undefined) => (pass === undefined || !list?.[pass] ? '' : ` ${list[pass].toFixed(list[pass] < 0.01 ? 4 : 3)}`);
  figure.querySelector('figcaption')!.innerHTML =
    `<span class="train">Trained on${at(now.train)}</span><span class="test">Kept apart${at(now.test)}</span>${before ? `<span class="before">Kept apart, last run${at(before.test)}</span>` : ''}<span>${pass === undefined ? 'Error after each pass' : `Pass ${pass + 1}`}</span>`;
};

export function drawCurve(figure: HTMLElement, now: History, before: History | null, passes: number): void {
  const svg = figure.querySelector('svg')!;
  const w = svg.clientWidth;
  const h = svg.clientHeight;
  if (!w || !h) return;
  const longest = Math.max(passes, now.test.length, before?.test.length ?? 0);
  shown.set(figure, { now, before, passes: longest });

  const highest = Math.max(1, ...[now.train, now.test, before?.test ?? []].flat().map((v) => Math.min(100, v)));
  const top = Math.ceil(Math.log10(highest) - 0.001);
  const lowest = Math.max(LOWEST, Math.min(-2, Math.floor(Math.log10(Math.max(1e-6, Math.min(1, ...now.train, ...now.test, ...(before?.test ?? [])))))));
  const x = (i: number) => LEFT + ((w - LEFT - RIGHT) * i) / Math.max(1, longest - 1);
  const y = (v: number) => TOP + ((h - TOP - BOTTOM) * (top - Math.max(lowest, Math.min(top, Math.log10(v || 1e-9))))) / (top - lowest);
  const path = (list: number[]) => {
    const skip = Math.max(1, Math.floor(list.length / 300));
    return list.length < 2 ? '' : `M${list.flatMap((v, i) => (i % skip && i !== list.length - 1 ? [] : [`${x(i).toFixed(1)} ${y(v).toFixed(1)}`])).join('L')}`;
  };
  const rows = Array.from({ length: top - lowest + 1 }, (_, i) => top - i);
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.innerHTML = [
    ...rows.map((p) => `<path class="rule" d="M${LEFT} ${y(10 ** p)}H${w - RIGHT}"/><text x="${LEFT - 7}" y="${y(10 ** p) + 4}" text-anchor="end">${p >= 0 ? 10 ** p : (10 ** p).toFixed(-p)}</text>`),
    `<text x="${LEFT}" y="${h - 4}">1</text><text x="${w - RIGHT}" y="${h - 4}" text-anchor="end">${longest}</text>`,
    before ? `<path class="before" d="${path(before.test)}"/>` : '',
    `<path class="train" d="${path(now.train)}"/><path class="test" d="${path(now.test)}"/><path class="pointer"/>`,
  ].join('');
  if (!figure.matches('.is-pointed')) write(figure);

  if (listening.has(figure)) return;
  listening.add(figure);
  svg.addEventListener('pointermove', (e) => {
    const state = shown.get(figure)!;
    const box = svg.getBoundingClientRect();
    const share = (e.clientX - box.left - LEFT) / (box.width - LEFT - RIGHT);
    const pass = Math.round(Math.max(0, Math.min(1, share)) * (state.passes - 1));
    figure.classList.add('is-pointed');
    svg.querySelector('.pointer')?.setAttribute('d', `M${LEFT + ((box.width - LEFT - RIGHT) * pass) / Math.max(1, state.passes - 1)} ${TOP}V${box.height - BOTTOM}`);
    write(figure, pass);
  });
  svg.addEventListener('pointerleave', () => {
    figure.classList.remove('is-pointed');
    svg.querySelector('.pointer')?.removeAttribute('d');
    write(figure);
  });
}
