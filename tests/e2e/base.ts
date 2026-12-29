import { readdirSync } from 'node:fs';
import { test as base, expect, type Page } from '@playwright/test';

export const PROJECTS = readdirSync('src/content/projects').map((f) => f.replace('.mdx', ''));
export const PAGES = ['/', ...PROJECTS.map((id) => `/projects/${id}/`)];

/** every test fails if the page logs an error, throws, or asks for a file that is not there. Visits are never counted */
export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      await page.route(/zgo\.at|goatcounter/, (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
      page.on('console', (m) => {
        // Firefox and WebKit write about their own graphics driver
        if (m.type() === 'error' && !/WebGL|GPU|THREE/.test(m.text())) problems.push(`console: ${m.text()}`);
      });
      page.on('pageerror', (e) => problems.push(`error: ${e.message}`));
      page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()}: ${r.url()}`));
      let cancelled = false;
      page.on('requestfailed', (r) => (cancelled ||= r.url().endsWith('.js') && /cancel/i.test(r.failure()?.errorText ?? '')));
      await use(problems);
      const real: string[] = [];
      for (const problem of problems) {
        // leaving a page cancels the scripts that were still on their way. Firefox reports that with the address, so if the file is there that was
        // all. WebKit reports it without the address, but it tells that the download was cancelled
        const script = /dynamically imported module: (\S+)/.exec(problem)?.[1];
        const left = script ? (await page.request.get(script)).ok() : cancelled && problem.endsWith('Importing a module script failed.');
        if (!left) real.push(problem);
      }
      expect(real).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** goes down the page as a person would, so everything that waits for the screen is loaded */
export const scrollThrough = async (page: Page) => {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = page.viewportSize()!.height * 0.8;
  for (let y = 0; y < height; y += step) {
    // two frames, because a busy browser can jump past a part before drawing it, and then its pictures are never asked for
    await page.evaluate(async (top) => {
      scrollTo({ top, behavior: 'instant' });
      for (let n = 0; n < 2; n++) await new Promise(requestAnimationFrame);
    }, y);
    await page.waitForTimeout(60);
  }
};

export const isWide = (page: Page) => page.viewportSize()!.width > 1000;
