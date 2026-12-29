/** the horse of the header walks with the scroll, and the menu shows the section on screen */
import { calm } from './preferences';

const STEP = 60; // pixels of scroll for each frame
const FRAMES = 10;
const horse = document.querySelector<SVGUseElement>('.brand use')!;
const menu = document.querySelector<HTMLElement>('#bar nav')!;
const strip = [...document.querySelectorAll<HTMLElement>('#strip div')];
const links = [...menu.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')];
const sections = links.map((a) => document.querySelector<HTMLElement>(a.hash));
let frame = -1;
let section = -2;
let keypoints: typeof import('./horse-strip') | null = null;

const walk = () => {
  const next = calm.matches ? 4 : (Math.floor(scrollY / STEP) + 4) % FRAMES;
  if (next === frame) return;
  frame = next;
  horse.setAttribute('href', `/horse.svg#f${frame}`);
  if (strip.length) keypoints?.light(strip, frame);
};

const mark = () => {
  if (links.length < 2) return;
  let now = -1;
  sections.forEach((s, i) => {
    if (s && s.getBoundingClientRect().top < innerHeight * 0.4) now = i;
  });
  if (innerHeight + scrollY > document.documentElement.scrollHeight - 80) now = links.length - 1;
  if (now === section) return;
  section = now;
  links.forEach((a, i) => (i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  if (menu.scrollWidth > menu.clientWidth) menu.scrollTo({ left: now < 0 ? 0 : links[now]!.offsetLeft - 60, behavior: calm.matches ? 'auto' : 'smooth' });
};

let queued = false;
const onScroll = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    walk();
    mark();
  });
};
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
walk();
mark();

if (strip.length)
  void import('./horse-strip').then((m) => {
    keypoints = m;
    m.light(strip, frame);
  });
