/** the five panels that open the site. One is open and plays, and the next one opens when it ends */
import { calm } from './preferences';
import { isOn, update } from './player';

/** seconds, for clips longer than this */
const LONGEST = 14;

const opening = document.querySelector<HTMLElement>('#opening')!;
const caption = document.querySelector<HTMLElement>('#opening-caption')!;
const panels = [...opening.querySelectorAll<HTMLButtonElement>('button')];
let current = 0;

const open = (index: number) => {
  current = index;
  panels.forEach((panel, i) => {
    panel.setAttribute('aria-pressed', String(i === index));
    panel.querySelector('s')!.style.transform = '';
    const video = panel.querySelector('video');
    if (i === index && video) video.currentTime = 0;
  });
  const { caption: text, title, path } = panels[index]!.dataset;
  const link = document.createElement('a');
  link.href = path!;
  link.textContent = title!;
  caption.replaceChildren(`${text} `, link);
  update();
};

opening.addEventListener('click', (e) => {
  const index = panels.indexOf((e.target as Element).closest('button')!);
  if (index >= 0 && index !== current) open(index);
});
opening.addEventListener('clip-ended', (e) => {
  if (panels[current]!.contains(e.target as Element)) open((current + 1) % panels.length);
});

const progress = () => {
  const video = panels[current]!.querySelector('video');
  if (video && !video.paused && isOn()) {
    const length = Math.min(LONGEST, video.duration || LONGEST);
    if (!calm.matches) panels[current]!.querySelector('s')!.style.transform = `scaleX(${Math.min(1, video.currentTime / length)})`;
    if (video.currentTime >= length) open((current + 1) % panels.length);
  }
  requestAnimationFrame(progress);
};
requestAnimationFrame(progress);
