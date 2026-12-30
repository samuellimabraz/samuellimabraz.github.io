/** the horse and its rider cross the screen and shout one of the phrases. scripts/horse.mjs draws the frames */
import '~/styles/gallop.css';
import { calm } from './preferences';

const FRAMES = Object.values(import.meta.glob<string>('~/media/rider/*.svg', { eager: true, query: '?url', import: 'default' }));
const PHRASES = ['Avante, cavalaria!', 'Sente a pressão!', 'O sistema é bruto!', 'Chucrão!', 'Seguuuura, peão!'];
const BALLOON =
  '<svg viewBox="0 0 300 92" preserveAspectRatio="none"><path d="M9 14C60 5 190 3 288 10c6 14 7 40 3 60-60 7-126 8-184 6-7 5-20 11-37 13 6-5 10-9 12-14-26-1-50-3-72-6C3 50 3 30 9 14Z" fill="#fbf8ef"/><path d="M10 13C60 4 190 1 289 9 200 7 80 8 12 16 7 30 6 50 11 67c22 4 46 5 73 6-1 5-4 10-8 14 14-3 24-8 31-13 58 2 124 1 182-5 4-20 3-44-2-60 9 14 11 46 6 64-62 9-128 9-184 7-10 7-24 13-46 14 8-5 13-10 15-16-26-1-50-3-71-7C1 52 1 28 10 13Z" fill="#21130d"/></svg>';
/** milliseconds of each frame of the stride */
const STRIDE = 62;
let last = -1;

export async function gallop(): Promise<void> {
  if (document.querySelector('.gallop')) return;
  let phrase: number;
  do phrase = Math.floor(Math.random() * PHRASES.length);
  while (phrase === last);
  last = phrase;

  const scene = document.createElement('div');
  scene.className = 'gallop';
  scene.setAttribute('aria-hidden', 'true');
  scene.innerHTML = `${FRAMES.map((src) => `<img alt="" src="${src}" />`).join('')}<b lang="pt-BR">${BALLOON}<span>${PHRASES[phrase]}</span></b>`;
  document.body.append(scene);
  const frames = [...scene.querySelectorAll('img')];
  try {
    // all of them ready before the first step, so none of them blinks
    await Promise.all(frames.map((img) => img.decode()));
  } catch {
    return scene.remove();
  }

  const width = scene.offsetWidth;
  const duration = calm.matches ? 2200 : Math.max(3600, innerWidth * 3);
  const start = performance.now();
  let shown = -1;

  const step = (now: number) => {
    const progress = Math.max(0, now - start) / duration;
    if (progress >= 1) return scene.remove();
    const next = calm.matches ? 6 : Math.floor(Math.max(0, now - start) / STRIDE) % frames.length;
    if (next !== shown) {
      frames[shown]?.classList.remove('shown');
      frames[next]!.classList.add('shown');
      shown = next;
    }
    const x = calm.matches ? (innerWidth - width) / 2 : progress * (innerWidth + width + 160) - width - 40;
    scene.style.transform = `translateX(${x}px)`;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
