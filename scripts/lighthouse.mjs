/**
 * Measures the finished site with Lighthouse, on a phone and on a computer. Run "npm run build" before.
 *
 *   npm run lighthouse                 the first page and three projects
 *   npm run lighthouse -- /projects/tinyml/
 *
 * The full reports are saved in reports/. The command fails when a score is below its target.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { preview } from 'astro';
import * as chromeLauncher from 'chrome-launcher';
import lighthouse, { desktopConfig } from 'lighthouse';

const TARGET = { phone: { performance: 90 }, computer: { performance: 95 } };
const OTHERS = { accessibility: 95, 'best-practices': 95, seo: 95 };
const asked = process.argv.slice(2);
const pages = asked.length ? asked : ['/', '/projects/nectar-sdk/', '/projects/signature-detection/', '/projects/imav-2025/'];

const server = await preview({ server: { port: 4331 }, logLevel: 'silent' });
const chrome = await chromeLauncher.launch({ chromePath: chromium.executablePath(), chromeFlags: ['--headless=new', '--no-sandbox'] });
await mkdir('reports', { recursive: true });
let failed = false;
const rows = [];
try {
  for (const path of pages)
    for (const device of ['phone', 'computer']) {
      const result = await lighthouse(
        `http://localhost:${server.port}${path}`,
        { port: chrome.port, output: 'html', logLevel: 'silent', blockedUrlPatterns: ['*goatcounter*', '*zgo.at*'] },
        device === 'computer' ? desktopConfig : undefined,
      );
      const { categories, audits } = result.lhr;
      const scores = Object.fromEntries(Object.entries(categories).map(([k, v]) => [k, Math.round(v.score * 100)]));
      for (const [k, target] of Object.entries({ ...TARGET[device], ...OTHERS })) if (scores[k] < target) failed = true;
      rows.push({
        page: path,
        device,
        ...scores,
        'largest paint': audits['largest-contentful-paint'].displayValue,
        'layout shift': audits['cumulative-layout-shift'].displayValue,
        blocking: audits['total-blocking-time'].displayValue,
        MB: (audits['total-byte-weight'].numericValue / 1e6).toFixed(2),
      });
      await writeFile(`reports/${path.replaceAll('/', '-').replace(/^-|-$/g, '') || 'home'}-${device}.html`, result.report);
    }
} finally {
  chrome.kill();
  await server.stop();
}
console.table(rows);
process.exit(failed ? 1 : 0);
