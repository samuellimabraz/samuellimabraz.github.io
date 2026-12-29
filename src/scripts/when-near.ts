/** runs once, when the element is about to come on screen. Heavy pieces are only downloaded then */
export function whenNear(target: string | Element, run: (element: Element) => unknown, margin = '600px 0px'): void {
  const element = typeof target === 'string' ? document.querySelector(target) : target;
  if (!element) return;
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      observer.disconnect();
      run(element);
    },
    { rootMargin: margin },
  );
  observer.observe(element);
}
