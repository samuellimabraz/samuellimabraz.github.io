/**
 * Plays the drawings of the project pages. A drawing opens on one clear moment and only moves when the visitor presses Play. It
 * waits while it is off screen and stops at the end. Choosing a step or dragging the line below it stops it there.
 */
import { type Pose, shape, type Track, transform } from '~/lib/ink/figure';
import { onChange } from './player';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const DEFAULT = [0, 0, 1, 0, 1] as const;

const start = (figure: HTMLElement) => {
  const tracks = JSON.parse(figure.querySelector('[data-tracks]')!.textContent!) as Record<string, Track>;
  const items = [...figure.querySelectorAll<SVGElement>('[data-track]')].map((element) => ({ element, track: tracks[element.dataset.track!]! }));
  const parts = [...figure.querySelectorAll<SVGElement>('[data-in]')].map((element) => ({ element, steps: element.dataset.in!.split(' ').map(Number), off: element.dataset.off ?? '0' }));
  const steps = [...figure.querySelectorAll<HTMLElement>('.figure-steps li')];
  const seconds = steps.map((s) => Number(s.dataset.seconds));
  const starts = seconds.map((_, i) => seconds.slice(0, i).reduce((a, b) => a + b, 0));
  const total = seconds.reduce((a, b) => a + b, 0);
  const range = figure.querySelector<HTMLInputElement>('input')!;
  const button = figure.querySelector<HTMLButtonElement>('.figure-play')!;

  const word = button.querySelector('span')!;

  let time = Number(range.value);
  let playing = false;
  /** the visitor pressed Play, so it goes on when it comes back to the screen */
  let wanted = false;
  /** nobody has moved it yet, so Play starts from the beginning and not from the still */
  let fresh = true;
  let seen = false;
  let last = 0;
  let current = -1;

  const show = () => {
    const step = Math.max(0, starts.findLastIndex((s) => time >= s));
    const part = Math.min(1, (time - starts[step]!) / seconds[step]!);
    for (const { element, track } of items) {
      const list = track.steps[step]!;
      const at = part * (list.length - 1);
      const i = Math.floor(at);
      const f = at - i;
      if (track.kind === 'text') {
        const text = track.steps[step]![Math.round(at)]!;
        if (element.textContent !== text) element.textContent = text;
      } else if (track.kind === 'draw') {
        const l = track.steps[step]!;
        element.setAttribute('stroke-dashoffset', String(1 - lerp(l[i]!, l[i + 1] ?? l[i]!, f)));
      } else if (track.kind === 'path') {
        const a = track.steps[step]![i]!;
        const b = track.steps[step]![i + 1] ?? a;
        element.setAttribute('d', shape(a.map((v, k) => lerp(v, b[k]!, f))));
      } else {
        const l = track.steps[step]!;
        const a = l[i]!;
        const b = l[i + 1] ?? a;
        const p = DEFAULT.map((d, k) => (k === 4 ? (f < 0.5 ? a : b)[4] ?? 1 : lerp(a[k] ?? d, b[k] ?? d, f))) as unknown as Pose;
        element.setAttribute('transform', transform(p));
        element.setAttribute('opacity', String(p[4]));
      }
    }
    if (step !== current) {
      current = step;
      steps.forEach((s, i) => {
        s.classList.toggle('is-now', i === step);
        s.firstElementChild!.setAttribute('aria-pressed', String(i === step));
      });
      for (const { element, steps: on, off } of parts) element.style.opacity = on.includes(step + 1) ? '1' : off;
    }
    range.value = String(time);
    range.style.setProperty('--done', `${(time / total) * 100}%`);
    range.setAttribute('aria-valuetext', `Step ${step + 1} of ${steps.length}`);
  };

  const frame = (now: number) => {
    if (!playing) return;
    // the time of the first frame can be a little before the click that asked for it
    time += Math.min(0.1, Math.max(0, now - last) / 1000);
    last = now;
    if (time >= total) return hold(total);
    show();
    requestAnimationFrame(frame);
  };
  const set = (value: boolean) => {
    if (value === playing) return;
    playing = value;
    button.classList.toggle('is-on', playing);
    word.textContent = playing ? 'Pause' : 'Play';
    button.setAttribute('aria-label', `${word.textContent} the drawing`);
    if (!playing) return;
    last = performance.now();
    requestAnimationFrame(frame);
  };
  const decide = () => set(wanted && seen && !document.hidden);
  const stop = () => {
    wanted = false;
    set(false);
  };
  const hold = (value: number) => {
    fresh = false;
    stop();
    time = Math.min(value, total - 0.001);
    show();
  };

  button.addEventListener('click', () => {
    if (playing) return stop();
    if (fresh || time >= total - 0.05) time = 0;
    fresh = false;
    wanted = true;
    set(true);
  });
  range.addEventListener('input', () => hold(Number(range.value)));
  steps.forEach((s, i) => s.firstElementChild!.addEventListener('click', () => {
    // the end of a step is where it can be read best
    hold(starts[i]! + seconds[i]! * 0.98);
  }));
  // the Pause of the whole site also stops the drawings, and its Play leaves them waiting
  onChange((on) => {
    if (!on) stop();
  });
  document.addEventListener('visibilitychange', decide);
  new IntersectionObserver(
    ([entry]) => {
      seen = entry!.isIntersecting;
      decide();
    },
    { threshold: 0.35 },
  ).observe(figure);
  figure.classList.add('is-ready');
  show();
};

for (const figure of document.querySelectorAll<HTMLElement>('[data-figure]')) start(figure);
