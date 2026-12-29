/** runs once, when the element is about to come on screen. Heavy pieces are only downloaded then, and a button pressed before that is pressed again when the piece is ready */
export function whenNear(target: string | Element, load: (element: Element) => Promise<unknown>, margin = '600px 0px'): void {
  const element = typeof target === 'string' ? document.querySelector(target) : target;
  if (!element) return;
  let early: HTMLButtonElement | null = null;
  const remember = (e: Event) => (early = (e.target as Element).closest('button') ?? early);
  element.addEventListener('click', remember);
  const observer = new IntersectionObserver(
    async (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      observer.disconnect();
      await load(element);
      element.removeEventListener('click', remember);
      early?.click();
    },
    { rootMargin: margin },
  );
  observer.observe(element);
}
