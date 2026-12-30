/**
 * Every clip of the site is played from here.
 *
 * A clip plays when it is well visible, up to LIMIT at the same time, and stops when it leaves the screen. When there are
 * more clips on screen than that, they take turns. One button stops all of them, and the choice is kept while the
 * visitor moves between pages. With reduced motion or data saving nothing starts by itself.
 */
import { calm, wantsQuiet } from './preferences';

/** how many clips play at the same time */
const LIMIT = { wide: 2, narrow: 1 };
/** a clip starts when this much of it is on screen, and stops below the second number */
const START = 0.6;
const STOP = 0.35;
/** seconds of a turn in the cards, when other clips are waiting */
const TURN = 8;
const KEY = 'clips';

interface Clip {
  element: HTMLElement;
  button: HTMLButtonElement | null;
  video: HTMLVideoElement | null;
  /** part of it on screen, from 0 to 1 */
  seen: number;
  playing: boolean;
  /** the visitor pressed play on this one */
  chosen: boolean;
  hovered: boolean;
  /** when the current turn started and when the last one ended, in milliseconds */
  since: number;
  rested: number;
  finished: boolean;
}

const clips = new Map<Element, Clip>();
const wide = matchMedia('(min-width: 1001px)');
const root = document.documentElement;
const listeners = new Set<(on: boolean) => void>();

const saved = () => {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
};
let on = saved() ? saved() === 'on' : !wantsQuiet();

/** the smallest file that covers the clip on this screen */
const widthFor = (clip: Clip) => {
  const widths = clip.element.dataset.widths!.split(',').map(Number);
  const picture = clip.element.querySelector('img');
  const ratio = picture ? Number(picture.getAttribute('width')) / Number(picture.getAttribute('height')) : 16 / 9;
  const box = clip.element.getBoundingClientRect();
  const density = Math.min(devicePixelRatio || 1, 2);
  const shown = Math.max(box.width, box.height * ratio) * density;
  // a little larger than the file is not visible in a moving picture, less so on a dense screen, and saves a much larger download
  const stretch = density > 1 ? 1.2 : 1.1;
  return [...widths].sort((a, b) => a - b).find((w) => w * stretch >= shown) ?? Math.max(...widths);
};

const createVideo = (clip: Clip) => {
  const id = clip.element.dataset.clip!;
  const width = widthFor(clip);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.disablePictureInPicture = true;
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('aria-hidden', 'true');
  video.tabIndex = -1;
  video.preload = 'auto';
  const add = (file: string, type: string) => {
    const source = document.createElement('source');
    source.src = `/media/clips/${file}`;
    source.type = type;
    video.append(source);
  };
  if (clip.element.dataset.av1!.split(',').includes(String(width))) add(`${id}-${width}.av1.mp4`, 'video/mp4; codecs="av01.0.05M.08"');
  add(`${id}-${width}.mp4`, 'video/mp4');
  video.addEventListener('playing', () => video.classList.add('is-ready'));
  // Safari starts a video again by itself when the pause arrives while it is still opening
  video.addEventListener('play', () => {
    if (!clip.playing) video.pause();
  });
  video.addEventListener('ended', () => {
    clip.finished = true;
    clip.element.dispatchEvent(new CustomEvent('clip-ended', { bubbles: true }));
    update();
  });
  (clip.element.querySelector('picture') ?? clip.element.firstElementChild)!.after(video);
  clip.video = video;
  return video;
};

const play = (clip: Clip) => {
  const video = clip.video ?? createVideo(clip);
  if (!clip.playing) {
    clip.since = performance.now();
    clip.playing = true;
    clip.button?.classList.add('is-on');
    label(clip);
  }
  if (clip.finished) {
    clip.finished = false;
    video.currentTime = 0;
  }
  if (video.paused)
    video.play().catch((error: DOMException) => {
      // the browser refused to start it, so the still stays and the button offers to play
      if (error.name === 'NotAllowedError') stop(clip);
    });
};

const stop = (clip: Clip) => {
  if (!clip.playing) return;
  clip.video?.pause();
  clip.playing = false;
  clip.chosen = false;
  clip.rested = performance.now();
  clip.button?.classList.remove('is-on');
  label(clip);
};

const label = (clip: Clip) => {
  const name = clip.button?.getAttribute('aria-label')?.replace(/^(Play|Pause) the clip\. /, '');
  if (name !== undefined) clip.button!.setAttribute('aria-label', `${clip.playing ? 'Pause' : 'Play'} the clip. ${name}`);
};

/** decides which clips should be playing right now */
function update(): void {
  const all = [...clips.values()];
  for (const clip of all) if (!clip.element.isConnected) clips.delete(clip.element);
  if (document.hidden) return all.forEach(stop);

  const visible = all.filter((c) => c.seen >= (c.playing ? STOP : START) && !c.element.closest('[data-clip-held]'));
  const limit = wide.matches ? LIMIT.wide : LIMIT.narrow;
  const now = performance.now();
  const waiting = visible.filter((c) => !c.playing).length > 0;
  const rank = (c: Clip) => {
    if (c.chosen) return 0;
    if (!on) return 9;
    if (c.hovered) return 1;
    // in the opening only the open panel plays, or the one under the mouse
    const panel = c.element.closest('[aria-pressed]');
    if (panel) return panel.getAttribute('aria-pressed') === 'true' ? 2 : 9;
    const over = c.playing && waiting && (c.finished || now - c.since > (c.button ? Infinity : TURN * 1000));
    return c.playing && !over ? 3 : over ? 5 : 4;
  };
  const chosen = visible
    .map((c) => ({ c, r: rank(c) }))
    .filter(({ r }) => r < 9)
    .sort((a, b) => a.r - b.r || a.c.rested - b.c.rested)
    .slice(0, limit)
    .map(({ c }) => c);
  for (const clip of all) if (!chosen.includes(clip)) stop(clip);
  for (const clip of chosen) play(clip);
}

const setOn = (value: boolean) => {
  on = value;
  try {
    sessionStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // private windows may refuse, and then the choice lasts only on this page
  }
  if (!on) for (const clip of clips.values()) clip.chosen = false;
  show();
  update();
  for (const f of listeners) f(on);
};

const show = () => {
  root.classList.toggle('clips-off', !on);
  for (const text of document.querySelectorAll('[data-pause] span')) text.textContent = on ? 'Pause' : 'Play';
};

/** true while clips may play by themselves */
export const isOn = () => on;
/** tells other moving pieces, such as the farm video, when the visitor presses Pause or Play */
export const onChange = (listener: (on: boolean) => void) => listeners.add(listener);

const observer = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      const clip = clips.get(e.target);
      if (!clip) continue;
      // a clip taller than the screen counts by how much of the screen it fills
      const screen = e.rootBounds?.height ?? innerHeight;
      clip.seen = e.isIntersecting ? e.intersectionRect.height / Math.min(e.boundingClientRect.height, screen) || 0 : 0;
    }
    update();
  },
  { rootMargin: '-60px 0px 0px', threshold: [0, 0.2, 0.35, 0.5, 0.6, 0.75, 1] },
);

for (const element of document.querySelectorAll<HTMLElement>('[data-clip]')) {
  const clip: Clip = { element, button: element.querySelector('.clip-button'), video: null, seen: 0, playing: false, chosen: false, hovered: false, since: 0, rested: 0, finished: false };
  clips.set(element, clip);
  observer.observe(element);

  clip.button?.addEventListener('click', () => {
    if (clip.playing) {
      // stopping one clip by hand means that nothing else should start in its place
      stop(clip);
      setOn(false);
    } else {
      clip.chosen = true;
      clip.seen = Math.max(clip.seen, START);
      if (!calm.matches) setOn(true);
      else update();
    }
  });
  const area = element.closest<HTMLElement>('.card, #opening button') ?? element;
  area.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'mouse') return;
    clip.hovered = true;
    update();
  });
  area.addEventListener('pointerleave', () => {
    clip.hovered = false;
  });
}

document.addEventListener('click', (e) => {
  if ((e.target as Element).closest('[data-pause]')) setOn(!on);
});
document.addEventListener('visibilitychange', update);
wide.addEventListener('change', update);
addEventListener('pageshow', update);
setInterval(() => {
  if (on && [...clips.values()].some((c) => c.playing)) update();
}, 1000);
show();

export { update };
