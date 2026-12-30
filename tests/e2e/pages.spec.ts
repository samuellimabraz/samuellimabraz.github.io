import { PAGES, expect, scrollThrough, test } from './base';

for (const path of PAGES)
  test(`${path} loads complete and fits the screen`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('h1')).toHaveCount(1);
    expect(await page.title()).toMatch(path === '/' ? /^Samuel Braz$/ : /, Samuel Braz$/);
    await scrollThrough(page);
    await page.waitForLoadState('networkidle');
    // on a slow computer the last pictures may still be on their way
    const waiting = () => page.evaluate(() => [...document.images].filter((i) => i.getClientRects().length && !i.complete).map((i) => i.currentSrc));
    await expect.poll(waiting, { timeout: 15_000 }).toEqual([]);

    const report = await page.evaluate(() => {
      const wide = document.documentElement.clientWidth;
      const visible = (e: Element) => e.getClientRects().length > 0;
      const images = [...document.images].filter(visible);
      return {
        sideways: document.documentElement.scrollWidth - wide,
        broken: images.filter((i) => i.complete && !i.naturalWidth).map((i) => i.currentSrc),
        withoutText: [...document.querySelectorAll('a, button')].filter((e) => visible(e) && !(e.textContent!.trim() || e.getAttribute('aria-label'))).map((e) => e.outerHTML.slice(0, 120)),
      };
    });
    expect(report).toEqual({ sideways: 0, broken: [], withoutText: [] });
  });

test('an address that does not exist shows the way back', async ({ page, problems }) => {
  const response = await page.goto('/nothing-here/');
  expect(response!.status()).toBe(404);
  await expect(page.locator('main a[href="/"]')).toBeVisible();
  problems.length = 0;
});
