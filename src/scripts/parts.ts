/** marks the part of a project page that is on screen */
const menu = document.querySelector<HTMLElement>('.parts');
if (menu) {
  const links = [...menu.querySelectorAll('a')];
  const parts = links.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1))));
  let current = -1;
  const mark = () => {
    let now = 0;
    parts.forEach((p, i) => {
      if (p && p.getBoundingClientRect().top < innerHeight * 0.4) now = i;
    });
    if (innerHeight + scrollY > document.documentElement.scrollHeight - 40) now = Math.max(now, current);
    if (now === current) return;
    current = now;
    links.forEach((a, i) => (i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    if (menu.scrollWidth > menu.clientWidth) menu.scrollTo({ left: links[now]!.offsetLeft - 40 });
  };
  let queued = false;
  addEventListener(
    'scroll',
    () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        mark();
      });
    },
    { passive: true },
  );
  mark();
}
