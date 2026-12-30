import type { Page } from '@playwright/test';
import { expect, isWide, test } from './base';

const playing = (page: Page) => page.evaluate(() => [...document.querySelectorAll('video')].filter((v) => !v.paused && !v.ended).length);
/** the picture of a clip in very small, to know if it changes */
const picture = (page: Page, selector: string) =>
  page.evaluate((s) => {
    const video = document.querySelector<HTMLVideoElement>(s)!;
    const canvas = Object.assign(document.createElement('canvas'), { width: 32, height: 32 });
    const context = canvas.getContext('2d')!;
    context.drawImage(video, 0, 0, 32, 32);
    return { time: video.currentTime, pixels: [...context.getImageData(0, 0, 32, 32).data] };
  }, selector);

test('the opening plays, moves and goes to the next clip', async ({ page }) => {
  await page.goto('/');
  const video = '#opening [aria-pressed="true"] video';
  await expect.poll(() => page.evaluate((s) => document.querySelector<HTMLVideoElement>(s)?.currentTime ?? 0, video), { timeout: 15_000 }).toBeGreaterThan(0.2);
  const first = await picture(page, video);
  const time = () => page.evaluate((s) => document.querySelector<HTMLVideoElement>(s)!.currentTime, video);
  await expect.poll(time, { timeout: 10_000 }).toBeGreaterThan(first.time + 0.4);
  const change = async () => {
    const { pixels } = await picture(page, video);
    return first.pixels.reduce((a, p, i) => a + Math.abs(p - pixels[i]), 0) / pixels.length;
  };
  await expect.poll(change, { timeout: 10_000 }).toBeGreaterThan(0.3);

  const title = await page.locator('#opening-caption a').textContent();
  await expect(page.locator('#opening-caption a')).not.toHaveText(title!, { timeout: 14_000 });
  await expect(page.locator('#opening button').nth(1)).toHaveAttribute('aria-pressed', 'true');
});

test('nothing keeps running in the first page after Pause', async ({ page }) => {
  await page.addInitScript(() => {
    const ask = window.requestAnimationFrame.bind(window);
    Object.assign(window, { asked: 0 });
    window.requestAnimationFrame = (f) => {
      (window as unknown as { asked: number }).asked++;
      return ask(f);
    };
  });
  const asked = () => page.evaluate(() => (window as unknown as { asked: number }).asked);
  await page.goto('/');
  const bar = page.locator('#opening [aria-pressed="true"] s');
  await expect(bar).toHaveAttribute('style', /scaleX\(0\.\d/, { timeout: 15_000 });
  await page.locator('[data-pause]').first().click();
  await expect.poll(() => playing(page)).toBe(0);
  await page.waitForTimeout(300);
  const before = await asked();
  await page.waitForTimeout(700);
  expect((await asked()) - before).toBeLessThan(5);

  const stopped = (await bar.getAttribute('style'))!;
  await page.locator('[data-pause]').first().click();
  // on a phone the button is further down, and the clip waits while it is off screen
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(bar).not.toHaveAttribute('style', stopped);
});

test('each clip of the opening is shown whole', async ({ page }) => {
  await page.goto('/');
  const panels = page.locator('#opening button');
  for (let i = 0; i < (await panels.count()); i++) {
    const panel = panels.nth(i);
    await panel.click();
    await expect(panel).toHaveAttribute('aria-pressed', 'true');
    // how much of the picture is cut, from 0 to 1. A clip with a margin beside it is not cut
    const cut = () =>
      panel.evaluate((p) => {
        const image = p.querySelector('img')!;
        const box = p.getBoundingClientRect();
        const ratio = image.naturalWidth / image.naturalHeight / (box.width / box.height);
        return getComputedStyle(image).objectFit === 'contain' ? 0 : 1 - Math.min(ratio, 1 / ratio);
      });
    await expect.poll(cut).toBeLessThan(0.02);
    // the panel takes a moment to open
    const area = async () => {
      const { width, height } = (await panel.boundingBox())!;
      return width * height;
    };
    await expect.poll(area).toBeGreaterThan(40_000);
  }
});

test('never more clips than the limit, and Pause stops all of them', async ({ page }) => {
  await page.goto('/');
  const limit = isWide(page) ? 2 : 1;
  const height = await page.evaluate(() => document.querySelector('#competitions')!.getBoundingClientRect().top + scrollY);
  let most = 0;
  for (let y = 0; y < height; y += 260) {
    await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
    await page.waitForTimeout(220);
    most = Math.max(most, await playing(page));
  }
  expect(most).toBeGreaterThan(0);
  expect(most).toBeLessThanOrEqual(limit);

  await page.locator('#cards').scrollIntoViewIfNeeded();
  await page.locator('#projects [data-pause]').first().click();
  await expect.poll(() => playing(page)).toBe(0);
  await page.goto('/projects/nectar-sdk/');
  await page.waitForTimeout(700);
  expect(await playing(page)).toBe(0);
});

test('a clip that the browser starts again after Pause is stopped', async ({ page }) => {
  await page.goto('/');
  await expect.poll(() => playing(page)).toBeGreaterThan(0);
  await page.locator('[data-pause]').first().click();
  await expect.poll(() => playing(page)).toBe(0);
  // Safari does this by itself when the pause arrives while the video is still starting
  await page.evaluate(() => document.querySelector('video')!.play().catch(() => {}));
  await expect.poll(() => playing(page)).toBe(0);
});

test('a clip in a project has its own button', async ({ page }) => {
  await page.goto('/projects/sae-2026/');
  const button = page.locator('.clip-button').first();
  await button.scrollIntoViewIfNeeded();
  await expect(button).toHaveClass(/is-on/, { timeout: 10_000 });
  await button.click();
  await expect(button).not.toHaveClass(/is-on/);
  await expect.poll(() => playing(page)).toBe(0);
  await button.click();
  await expect(button).toHaveClass(/is-on/);
  await expect.poll(() => playing(page)).toBeGreaterThan(0);
});

test('no clip is shown larger than its recording', async ({ page }) => {
  for (const path of ['/', '/projects/nectar-sdk/', '/projects/imav-2025/', '/projects/imav-2024/', '/projects/cbr-2025/', '/projects/board-bringup/']) {
    await page.goto(path);
    const large = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[data-clip]')]
        .filter((c) => c.getClientRects().length)
        .map((c) => {
          const box = c.getBoundingClientRect();
          const img = c.querySelector('img')!;
          const ratio = Number(img.getAttribute('width')) / Number(img.getAttribute('height'));
          const widest = Math.max(...c.dataset.widths!.split(',').map(Number));
          return { clip: c.dataset.clip, scale: Math.max(box.width, box.height * ratio) / widest };
        })
        .filter((c) => c.scale > 1.02),
    );
    expect(large, path).toEqual([]);
  }
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('nothing plays until it is asked to', async ({ page }) => {
    const files: string[] = [];
    page.on('request', (r) => r.url().includes('/media/clips/') && files.push(r.url()));
    await page.goto('/projects/sae-2026/');
    await page.waitForTimeout(900);
    expect(await playing(page)).toBe(0);
    expect(files).toEqual([]);
    const button = page.locator('.clip-button').first();
    await button.click();
    await expect.poll(() => playing(page)).toBe(1);
  });
});
