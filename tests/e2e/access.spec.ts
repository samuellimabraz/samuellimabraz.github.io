import AxeBuilder from '@axe-core/playwright';
import { PAGES, expect, scrollThrough, test } from './base';

test.describe('accessibility', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'the tool reads the structure and the styles, which are the same in every browser');
  for (const path of PAGES)
    test(`${path} has no accessibility problems that a tool can find`, async ({ page }) => {
      test.slow(path === '/', 'the first page is long, and the tool looks at every element');
      await page.goto(path);
      await scrollThrough(page);
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
      expect(violations.map((v) => `${v.impact} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`)).toEqual([]);
    });
});

test('the keyboard reaches the content, the filters and the clips', async ({ page, browserName, isMobile }) => {
  test.skip(browserName === 'webkit' || isMobile, 'Safari only moves to links when the person turns that on');
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  await page.locator('#projects input').first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#projects input:checked').first()).toBeFocused();
  await page.goto('/projects/sae-2026/');
  const button = page.locator('.clip-button').first();
  await button.focus();
  await expect(button).toHaveAttribute('aria-label', /^(Play|Pause) the clip\./);
});
