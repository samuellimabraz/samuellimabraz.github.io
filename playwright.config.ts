import { defineConfig, devices } from '@playwright/test';

const PORT = 4329;
const SIZES = {
  desktop: { viewport: { width: 1440, height: 900 } },
  tablet: { viewport: { width: 768, height: 1024 }, hasTouch: true },
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 },
};
const BROWSERS = { chromium: devices['Desktop Chrome'], firefox: devices['Desktop Firefox'], webkit: devices['Desktop Safari'] };
/** WebKit draws and decodes video without a graphics card here, so it needs more time and fewer tests at once */
const SLOW = { timeout: 90_000, workers: 2 };

/** tests the finished site, so run "npm run build" before */
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : 4,
  timeout: 45_000,
  // ends before the limit of the job, so the report is still saved
  globalTimeout: process.env.CI ? 15 * 60_000 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  webServer: { command: `npx astro preview --port ${PORT}`, port: PORT, reuseExistingServer: !process.env.CI },
  projects: Object.entries(BROWSERS).flatMap(([browser, device]) => Object.entries(SIZES).map(([size, options]) => ({ name: `${browser}-${size}`, use: { ...device, ...options }, ...(browser === 'webkit' && SLOW) }))),
});
