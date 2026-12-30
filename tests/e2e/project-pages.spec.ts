import { expect, test } from './base';

test('a card opens the project, and the way back returns to the list', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('#cards a').first();
  const title = await card.locator('h3').textContent();
  await card.click();
  await expect(page.locator('h1')).toHaveText(title!);
  await page.locator('.back').click();
  await expect(page).toHaveURL(/\/#projects$/);
});

test('the parts of a long page follow the scroll', async ({ page }) => {
  await page.goto('/projects/nectar-sdk/');
  const parts = page.locator('.parts a');
  await expect(parts.first()).toHaveAttribute('aria-current', 'true');
  await parts.nth(2).click();
  await expect(parts.nth(2)).toHaveAttribute('aria-current', 'true');
  const target = page.locator(await parts.nth(2).evaluate((a) => (a as HTMLAnchorElement).hash));
  await expect(target).toBeInViewport();
});

test('previous and next go through all the competitions', async ({ page }) => {
  await page.goto('/projects/imav-2026/');
  let pages = 1;
  while (await page.locator('.neighbors .after').count()) {
    await page.locator('.neighbors .after').click();
    await expect(page.locator('h1')).toBeVisible();
    await page.waitForLoadState();
    if (++pages > 12) break;
  }
  expect(pages).toBe(7);
});

test('a competition lists its registered software', async ({ page }) => {
  await page.goto('/projects/sae-2025/');
  await expect(page.locator('#registered-software ~ .files li').filter({ hasText: /BR51\d+-\d/ })).toHaveCount(3);
  await page.goto('/projects/imav-2024/');
  await expect(page.locator('#registered-software')).toHaveCount(0);
});

test('a large diagram opens in full size', async ({ page }) => {
  await page.goto('/projects/quantum-assistant/');
  const diagrams = page.locator('a.frame');
  await expect(diagrams).toHaveCount(2);
  for (const url of await diagrams.evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).href))) {
    const width = await page.evaluate(async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return image.naturalWidth;
    }, url);
    expect(width).toBeGreaterThan(2500);
  }
});

test('the certainty control hides signatures', async ({ page }) => {
  await page.goto('/projects/signature-detection/');
  await expect(page.locator('#signature .large')).toHaveText('7 signatures');
  await page.locator('#certainty').fill('78');
  await expect(page.locator('#signature .large')).toHaveText('4 signatures');
  await expect(page.locator('#signature .mark.is-out')).toHaveCount(3);
  await page.locator('#certainty').fill('85');
  await expect(page.locator('#signature .says')).toHaveText('No box is this certain.');
});

test('the page of Chunkr shows its reading order', async ({ page }) => {
  await page.goto('/projects/chunkr-layout/');
  await page.locator('#layout').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Reading order' }).click();
  await expect(page.locator('#layout svg text')).toHaveCount(27, { timeout: 15_000 });
  await page.getByRole('button', { name: 'Regions' }).click();
  await expect(page.locator('#layout svg text')).toHaveCount(0);
});

test('a button pressed before its script arrives still works', async ({ page }) => {
  let arrive = () => {};
  const held = new Promise<void>((resolve) => (arrive = resolve));
  await page.route(/_astro\/layout\..*\.js/, async (route) => {
    await held;
    await route.continue();
  });
  const asked = page.waitForRequest(/_astro\/layout\..*\.js/);
  // WebKit can wait for the held script before it says that the page has loaded
  await page.goto('/projects/chunkr-layout/', { waitUntil: 'domcontentloaded' });
  await page.locator('#layout').scrollIntoViewIfNeeded();
  await asked;
  await page.getByRole('button', { name: 'Reading order' }).click();
  arrive();
  await expect(page.locator('#layout svg text')).toHaveCount(27, { timeout: 15_000 });
});

test('every arrow of a diagram ends at a box', async ({ page }) => {
  await page.goto('/projects/pid-controller/');
  const flow = page.locator('.flow').first();
  await flow.scrollIntoViewIfNeeded();
  await expect(flow.locator('.arrow')).toHaveCount(page.viewportSize()!.width > 700 ? 9 : 5);
  /** the distance from the end of each arrow to the nearest box, or to the nearest column on a phone */
  const gaps = await flow.evaluate((e) => {
    const outer = e.getBoundingClientRect();
    const boxes = [...e.querySelectorAll('[data-box], .column')].map((b) => b.getBoundingClientRect());
    return [...e.querySelectorAll<SVGElement>('.arrow')].map((a) => {
      const [x, y] = a.dataset.end!.split(' ').map(Number);
      return Math.min(...boxes.map((b) => Math.hypot(Math.max(b.left - outer.left - x!, 0, x! - b.right + outer.left), Math.max(b.top - outer.top - y!, 0, y! - b.bottom + outer.top))));
    });
  });
  for (const gap of gaps) expect(gap).toBeLessThan(8);
});
