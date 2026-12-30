/** lights one frame of the strip and draws its keypoints */
import { BONES, frameAt } from '~/lib/horse/gait';

const skeleton = (index: number) => {
  const points = frameAt(index);
  const lines = BONES.map(([a, b]) => `<line x1="${points[a]![0]}" y1="${points[a]![1]}" x2="${points[b]![0]}" y2="${points[b]![1]}"/>`);
  const dots = points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.6"/>`);
  return `<svg class="keypoints" viewBox="-205 -200 410 203">${lines.join('')}${dots.join('')}</svg>`;
};

export function light(cells: HTMLElement[], frame: number): void {
  const shown = innerWidth <= 700 ? 5 : cells.length;
  const now = frame % shown;
  cells.forEach((cell, i) => {
    if (cell.classList.contains('is-on') === (i === now)) return;
    cell.classList.toggle('is-on', i === now);
    cell.querySelector('.keypoints')?.remove();
    if (i === now) cell.insertAdjacentHTML('beforeend', skeleton(i));
  });
}
