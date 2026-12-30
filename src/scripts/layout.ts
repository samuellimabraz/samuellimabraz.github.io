/** the page of the Chunkr project, with its regions or with the order in which they are read */
import { calm } from './preferences';

type Region = [kind: string, x: number, y: number, w: number, h: number];
const root = document.querySelector<HTMLElement>('#layout')!;
const regions = JSON.parse(root.dataset.regions!) as Region[];
const marks = [...root.querySelectorAll<HTMLElement>('.mark')];
const svg = root.querySelector('svg')!;
const says = root.querySelector('.says')!;
const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-mode]')];
let timer = 0;

/** a point near the start of the region, where a person begins to read it */
const start = ([, x, y, w, h]: Region) => [x + Math.min(w / 2, 60), y + Math.min(h / 2, 26)] as const;

const showUntil = (count: number) => {
  const points = regions.slice(0, count).map(start);
  const numbers = points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="14"/><text x="${x}" y="${y + 5.5}" text-anchor="middle">${i + 1}</text>`);
  svg.innerHTML = `<path d="M${points.map((p) => p.join(' ')).join('L')}"/>${numbers.join('')}`;
  marks.forEach((m, i) => {
    m.classList.toggle('is-dim', i >= count);
    m.classList.toggle('is-hot', i === count - 1);
  });
};

const showRegions = () => {
  svg.innerHTML = '';
  marks.forEach((m) => m.classList.remove('is-dim', 'is-hot'));
  says.textContent = matchMedia('(hover: hover)').matches ? `There are ${regions.length} regions. Move over one to see what it is.` : `There are ${regions.length} regions. Touch one to see what it is.`;
};

const showOrder = () => {
  says.textContent = `The ${regions.length} regions in the order a person would read them.`;
  let count = calm.matches ? regions.length : 0;
  if (count) return showUntil(count);
  timer = window.setInterval(() => {
    showUntil(++count);
    if (count >= regions.length) clearInterval(timer);
  }, 260);
};

for (const button of buttons)
  button.addEventListener('click', () => {
    clearInterval(timer);
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    if (button.dataset.mode === 'order') showOrder();
    else showRegions();
  });

root.querySelector('.page')!.addEventListener('pointerover', (e) => {
  const mark = (e.target as Element).closest<HTMLElement>('.mark');
  if (!mark || svg.innerHTML) return;
  const index = Number(mark.dataset.region);
  marks.forEach((m) => m.classList.toggle('is-hot', m === mark));
  says.textContent = `${regions[index]![0]}, number ${index + 1} in the reading order.`;
});
showRegions();
