import { expect, test } from './base';

const FIGURES = [['sae-2026', 1], ['imav-2026', 1], ['imav-2025', 1], ['cbr-2025', 2], ['sae-2025', 1], ['imav-2023', 1], ['cafedl', 1]] as const;

for (const [id, count] of FIGURES) {
  test(`the drawing of ${id} waits, plays, pauses and goes to a step`, async ({ page }) => {
    await page.goto(`/projects/${id}/`);
    const figures = page.locator('[data-figure]');
    await expect(figures).toHaveCount(count);
    for (const figure of await figures.all()) {
      const moment = figure.locator('input');
      const button = figure.locator('.figure-play');
      await figure.locator('.figure-panels').scrollIntoViewIfNeeded();
      await expect(figure).toHaveClass(/is-ready/);
      await expect(button).toHaveAccessibleName('Play the drawing');
      const still = Number(await moment.inputValue());
      expect(still).toBeGreaterThan(0);
      await page.waitForTimeout(400);
      expect(Number(await moment.inputValue())).toBe(still);
      // the first Play starts from the beginning, before the moment of the still. A slow machine takes a while to draw it
      await button.click();
      await expect(button).toHaveAccessibleName('Pause the drawing');
      await expect.poll(async () => Number(await moment.inputValue())).toBeLessThan(still);
      const before = Number(await moment.inputValue());
      await expect.poll(async () => Number(await moment.inputValue())).toBeGreaterThan(before + 0.3);
      await button.click();
      await expect(button).toHaveAccessibleName('Play the drawing');
      const stopped = await moment.inputValue();
      await page.waitForTimeout(300);
      expect(await moment.inputValue()).toBe(stopped);
      const step = figure.locator('.figure-steps button').nth(2);
      await step.click();
      await expect(step).toHaveAttribute('aria-pressed', 'true');
      await expect(figure.locator('.is-now')).toHaveCount(1);
      await expect(moment).toHaveAttribute('aria-valuetext', /^Step 3 of/);
    }
  });
}

test('a drawing stops at the end, waits off screen and obeys the Pause of the site', async ({ page }) => {
  await page.goto('/projects/cafedl/');
  const figure = page.locator('[data-figure]');
  const button = figure.locator('.figure-play');
  const moment = figure.locator('input');
  const now = async () => Number(await moment.inputValue());
  await figure.locator('.figure-panels').scrollIntoViewIfNeeded();
  await expect(figure).toHaveClass(/is-ready/);
  const end = Number(await moment.getAttribute('max'));

  await moment.fill(String(end - 0.6));
  await button.click();
  await expect(button).toHaveAccessibleName('Pause the drawing');
  await expect(button).toHaveAccessibleName('Play the drawing', { timeout: 10_000 });
  expect(await now()).toBeGreaterThan(end - 0.2);

  await button.click();
  await expect.poll(now).toBeLessThan(end - 1);
  await expect.poll(now).toBeGreaterThan(0.2);
  const place = await page.evaluate(() => scrollY);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(button).toHaveAccessibleName('Play the drawing');
  await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), place);
  await expect(button).toHaveAccessibleName('Pause the drawing');

  // pressed from the page, because reaching the button at the end of the page would take the drawing off the screen
  const press = () => page.evaluate(() => document.querySelector<HTMLElement>('[data-pause]')!.click());
  await press();
  await expect(button).toHaveAccessibleName('Play the drawing');
  await press();
  await page.waitForTimeout(300);
  await expect(button).toHaveAccessibleName('Play the drawing');
});

test('a drawing waits when the visitor asked for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/projects/sae-2026/');
  const figure = page.locator('[data-figure]');
  await figure.scrollIntoViewIfNeeded();
  await expect(figure).toHaveClass(/is-ready/);
  const moment = await figure.locator('input').inputValue();
  await page.waitForTimeout(500);
  expect(await figure.locator('input').inputValue()).toBe(moment);
  await figure.locator('.figure-play').click();
  await expect.poll(() => figure.locator('input').inputValue()).not.toBe(moment);
});

test('the class diagram goes to a package, moves and zooms', async ({ page }) => {
  await page.goto('/projects/cafedl/');
  const classes = page.locator('#classes');
  await classes.scrollIntoViewIfNeeded();
  await expect(classes).toHaveClass(/is-ready/);
  const plane = classes.locator('.plane');
  const place = () => plane.evaluate((e) => {
    const m = new DOMMatrix((e as HTMLElement).style.transform);
    return [m.a, m.e, m.f] as const;
  });
  const [whole] = await place();
  await classes.getByRole('button', { name: 'Optimizers' }).click();
  await expect(classes.getByRole('button', { name: 'Optimizers' })).toHaveAttribute('aria-pressed', 'true');
  await expect(classes.locator('.says')).toContainText('Adam');
  const [close, x] = await place();
  expect(close).toBeGreaterThanOrEqual(0.74);
  await classes.locator('.map').focus();
  await page.keyboard.press('ArrowLeft');
  expect((await place())[1]).toBeGreaterThan(x);
  await classes.getByRole('button', { name: 'Zoom out' }).click();
  expect((await place())[0]).toBeLessThan(close);
  await classes.getByRole('button', { name: 'Whole library' }).click();
  expect((await place())[0]).toBeCloseTo(whole, 4);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('a drawing is one clear moment and the class diagram is a picture', async ({ page }) => {
    await page.goto('/projects/cafedl/');
    const parts = page.locator('[data-figure] [data-in]');
    const shown = await parts.evaluateAll((all) => all.filter((e) => getComputedStyle(e).opacity === '1').map((e) => (e as SVGElement).dataset.in!));
    expect(shown.length).toBeGreaterThan(0);
    for (const steps of shown) expect(steps.split(' ')).toContain('4');
    await expect(page.locator('.figure-time')).toBeHidden();
    await expect(page.locator('#classes img')).toBeVisible();
    await expect(page.locator('#classes .choices')).toBeHidden();
  });
});
