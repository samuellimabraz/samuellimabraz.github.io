import type { Page } from '@playwright/test';
import { expect, isWide, test } from './base';

const open = async (page: Page) => {
  await page.goto('/');
  await page.locator('#nn').scrollIntoViewIfNeeded();
  await expect(page.locator('#nn')).toHaveAttribute('data-status', 'ready', { timeout: 20_000 });
  // on a phone the groups start closed
  const closed = page.locator('.setup details:not([open]) summary');
  while (await closed.count()) await closed.first().click();
};
const passes = async (page: Page) => Number(await page.locator('.pass b').textContent());
const train = (page: Page) => page.locator('[data-do="train"]');

test('it opens stopped and trains only when asked', async ({ page }) => {
  await open(page);
  await page.waitForTimeout(700);
  expect(await passes(page)).toBe(0);
  await expect(page.locator('.neuron[data-neuron]')).toHaveCount(12);

  // new settings change the network on screen, still without training
  await page.locator('.surfaces').getByText('Saddle').click();
  await page.getByRole('button', { name: 'Add a layer' }).click();
  await page.getByRole('button', { name: 'One neuron less in layer 1' }).click();
  await expect(page.locator('.neuron[data-neuron]')).toHaveCount(17);
  expect(await passes(page)).toBe(0);

  // many passes, so it is still training when the test asks it to stop
  await page.locator('input[name="passes"]').fill('1000');
  await train(page).click();
  await expect.poll(() => passes(page)).toBeGreaterThan(5);
  await train(page).click();
  await expect(page.locator('#nn')).toHaveAttribute('data-status', 'paused');
  const at = await passes(page);
  await page.waitForTimeout(400);
  expect(await passes(page)).toBe(at);
  await page.locator('[data-do="one"]').click();
  await expect.poll(() => passes(page)).toBe(at + 1);
});

test('pause answers to a press of normal length', async ({ page }) => {
  await open(page);
  await page.locator('input[name="passes"]').fill('1000');
  await train(page).click();
  await expect.poll(() => passes(page)).toBeGreaterThan(5);
  // Safari forgets a press when the text of the button is written again before the release
  await train(page).click({ delay: 150 });
  await expect(page.locator('#nn')).toHaveAttribute('data-status', 'paused');
});

test('training starts even when a setting has just changed', async ({ page }) => {
  await open(page);
  await page.locator('input[name="passes"]').fill('1000');
  await page.evaluate(() => {
    const select = document.querySelector<HTMLSelectElement>('#nn [name="optimizer"]')!;
    select.value = 'sgd';
    select.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector<HTMLElement>('#nn [data-do="train"]')!.click();
  });
  await expect.poll(() => passes(page)).toBeGreaterThan(20);
});

test('a new setting waits for the next run', async ({ page }) => {
  await open(page);
  await page.locator('[data-do="one"]').click();
  await expect.poll(() => passes(page)).toBe(1);
  await page.locator('[name="optimizer"]').selectOption('rmsprop');
  await expect(page.locator('.run-note')).toContainText('next run');
  await page.waitForTimeout(400);
  expect(await passes(page)).toBe(1);
  await expect(train(page)).toHaveText('Train');
  await page.locator('[name="optimizer"]').selectOption('adam');
  await expect(page.locator('.run-note')).toBeEmpty();
  await expect(train(page)).toHaveText('Continue');
});

test('it learns, compares with the last run, and measures a neuron', async ({ page }) => {
  await open(page);
  await page.locator('[name="passes"]').fill('100');
  await train(page).click();
  await expect(page.locator('#nn')).toHaveAttribute('data-status', 'finished', { timeout: 30_000 });
  expect(await passes(page)).toBe(100);
  expect(Number(await page.locator('[data-score="test.fit"]').textContent())).toBeGreaterThan(0.8);

  await page.locator('[data-neuron="0,1"]').click();
  await expect(page.locator('.explain')).toContainText('Layer 1, neuron 2');
  await expect(page.locator('.explain')).toContainText('without it');
  await page.getByRole('button', { name: 'Turn this neuron off' }).click();
  await expect(page.locator('[data-neuron="0,1"]')).toHaveClass(/is-off/);
  await page.getByRole('button', { name: 'See the whole network' }).click();

  await page.locator('[data-do="reset"]').click();
  await expect.poll(() => passes(page)).toBe(0);
  await expect(page.locator('.curve path.before')).toHaveCount(1);
});

test('the 3D view turns to every side and zooms, and never holds the page', async ({ page, browserName }) => {
  await open(page);
  const eye = () => page.evaluate(() => (document.querySelector('#nn') as HTMLElement & { view?: { viewpoint: number[] } }).view?.viewpoint ?? null);
  await expect.poll(eye, { timeout: 15_000 }).not.toBeNull();
  const canvas = page.locator('.stage canvas');
  await canvas.scrollIntoViewIfNeeded();
  const first = (await eye())!;
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect.poll(async () => Math.hypot(...(await eye())!)).toBeLessThan(Math.hypot(...first) * 0.85);
  await page.getByRole('button', { name: 'Reset view' }).click();
  await expect.poll(eye).toEqual(first);

  if (isWide(page)) {
    const box = (await canvas.boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    const scroll = () => page.evaluate(() => scrollY);
    const before = await scroll();
    await page.mouse.wheel(0, 120);
    await expect.poll(scroll).not.toBe(before);
    await canvas.scrollIntoViewIfNeeded();
    const now = (await canvas.boundingBox())!;
    await page.mouse.move(now.x + now.width / 2, now.y + now.height / 2);
    await page.mouse.down();
    await page.mouse.move(now.x + now.width / 2 + 90, now.y + now.height / 2 - 130, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => (await eye())![1]).toBeLessThan(first[1] - 0.4);
    await page.mouse.move(now.x + now.width / 2, now.y + now.height / 2);
    await page.waitForTimeout(400);
    const distance = Math.hypot(...(await eye())!);
    await page.mouse.wheel(0, -400);
    if (browserName !== 'webkit') await expect.poll(async () => Math.hypot(...(await eye())!)).toBeLessThan(distance - 0.1);
  }
  await canvas.focus();
  await page.keyboard.press('ArrowUp');
  await page.getByRole('button', { name: 'Top' }).click();
  await expect.poll(async () => (await eye())![1]).toBeGreaterThan(3);
});
