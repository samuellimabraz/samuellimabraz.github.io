import { expect, isWide, test } from './base';

test('filters and the list work', async ({ page }) => {
  await page.goto('/');
  const cards = page.locator('#cards > li:visible');
  const all = await cards.count();
  expect(all).toBeGreaterThan(20);
  await page.locator('#projects').getByText('Small boards', { exact: true }).first().click();
  await expect(cards).not.toHaveCount(all);
  expect(await cards.count()).toBeGreaterThan(1);
  await page.locator('#projects').getByText('All', { exact: true }).click();
  await expect(cards).toHaveCount(all);
  await page.locator('#projects').getByText('List', { exact: true }).click();
  await expect(cards).toHaveCount(0);
  await expect(page.locator('#rows a:visible')).toHaveCount(all);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('filters, links and pictures still work', async ({ page }) => {
    await page.goto('/');
    const cards = page.locator('#cards > li:visible');
    const all = await cards.count();
    await page.locator('#projects').getByText('Small boards', { exact: true }).first().click();
    expect(await cards.count()).toBeLessThan(all);
    await cards.first().locator('a').click();
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.needs-js:visible')).toHaveCount(0);
  });
});

for (const [old, now] of [
  ['/#projects/nectar-sdk', '/projects/nectar-sdk/'],
  ['/#projects/imav-2025', '/projects/imav-2025/'],
  ['/#nn', '/#playground'],
  ['/#work', '/#experience'],
  ['/#awards', '/#competitions'],
  ['/#certificates', '/#certificates'],
])
  test(`the old address ${old} still works`, async ({ page }) => {
    // the page changes its own address while it loads, so waiting for the load of the old one may never end
    await page.goto(old, { waitUntil: 'commit' });
    await page.waitForURL((url) => url.pathname + url.hash === now, { waitUntil: 'commit' });
    await expect(page.locator('h1')).toBeVisible();
    if (now.startsWith('/#')) {
      const section = page.locator(now.slice(1));
      await expect.poll(async () => (await section.boundingBox())!.y).toBeLessThan(300);
    }
  });

test('the menu marks the section on screen', async ({ page }) => {
  await page.goto('/');
  await page.locator('#bar nav a', { hasText: 'About' }).click();
  await expect(page.locator('#bar nav [aria-current]')).toHaveText('About');
  await expect(page.locator('#about h2')).toBeInViewport();
});

test('the markers show their number and angle', async ({ page }) => {
  await page.goto('/');
  await page.locator('#competitions').scrollIntoViewIfNeeded();
  const marker = page.locator('.marker').nth(1);
  await marker.scrollIntoViewIfNeeded();
  // the line is laid when the script of the markers has arrived
  await expect(page.locator('#course .done')).toHaveAttribute('d', /^M/);
  const label = marker.locator('span');
  if (isWide(page)) {
    const box = (await marker.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.2);
    await expect(label).toHaveText(/^id \d, turned [2-9]\d°$/);
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await expect(label).toHaveText(/^id \d, turned \d°$/);
  } else {
    await marker.tap();
    await expect(label).toHaveText(/^id \d, turned [2-9]\d°$/);
  }
  await expect(marker).toHaveClass(/is-seen/);
});

test('the farm video changes the view from the menu', async ({ page }) => {
  await page.goto('/');
  const farm = page.locator('#farm');
  await farm.scrollIntoViewIfNeeded();
  const right = () =>
    page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('#farm canvas')!;
      const { data } = canvas.getContext('2d')!.getImageData(Math.round(canvas.width * 0.7), Math.round(canvas.height * 0.3), 40, 40);
      return [0, 1, 2].map((c) => data.filter((_, i) => i % 4 === c).reduce((a, b) => a + b, 0) / 1600);
    });
  await expect.poll(async () => (await right()).reduce((a, b) => a + b, 0), { timeout: 15_000 }).toBeGreaterThan(5);
  const depth = await right();
  await farm.locator('select').selectOption('edges');
  await expect.poll(async () => (await right()).reduce((a, v, i) => a + Math.abs(v - depth[i]), 0), { timeout: 15_000 }).toBeGreaterThan(20);
  await farm.locator('input').focus();
  await page.keyboard.press('End');
  await expect(farm.locator('.divider')).toHaveAttribute('style', /left: 100%/);
});

test('the farm video moves, and Pause stops it', async ({ page }) => {
  await page.goto('/');
  const farm = page.locator('#farm');
  await farm.scrollIntoViewIfNeeded();
  const time = () => farm.locator('video').evaluate((v) => (v as HTMLVideoElement).currentTime);
  await expect.poll(time, { timeout: 20_000 }).toBeGreaterThan(0.5);
  await farm.locator('[data-pause]').click();
  await page.waitForTimeout(300);
  const stopped = await time();
  await page.waitForTimeout(700);
  expect(await time()).toBe(stopped);
  await farm.locator('[data-pause]').click();
  await expect.poll(time, { timeout: 15_000 }).not.toBe(stopped);
});

test('the farm takes fewer pixels and smaller files on a slow machine', async ({ page }) => {
  // a machine that only draws ten pictures in a second
  await page.addInitScript(() => {
    window.requestAnimationFrame = (f) => window.setTimeout(() => f(performance.now()), 100);
  });
  const files: string[] = [];
  page.on('request', (r) => r.url().includes('/farm-') && files.push(r.url()));
  await page.goto('/');
  const farm = page.locator('#farm');
  await farm.scrollIntoViewIfNeeded();
  await expect.poll(() => files.length, { timeout: 15_000 }).toBeGreaterThan(0);
  // the first view ends, and the next one comes in the smaller size
  await expect.poll(() => files.some((f) => !f.includes('farm-depth') && f.includes('-848.')), { timeout: 30_000 }).toBe(true);
  expect(files.filter((f) => !f.includes('farm-depth') && f.includes('-1280.'))).toEqual([]);
  const scale = await farm.locator('canvas').evaluate((c) => (c as HTMLCanvasElement).width / c.clientWidth);
  expect(scale).toBeLessThan(1.05);
});

test('the horse runs with H and with three taps', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.keyboard.press('h');
  const horse = page.locator('.gallop');
  await expect(horse.locator('b')).toHaveText(/!$/);
  await expect(horse).toHaveCount(0, { timeout: 12_000 });
  // the three taps are sent together, because on a busy computer each click of the test can take more than half a second
  await page.locator('.brand').evaluate((brand: HTMLElement) => [1, 2, 3].forEach(() => brand.click()));
  await expect(horse).toHaveCount(1);
});
