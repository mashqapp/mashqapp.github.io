import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import lz from 'lz-string';

// The built site on a server of its own, so a test can publish a "new version" or pull the plug.
test.use({ serviceWorkers: 'allow' });

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let server: Server;
let site = '';
let version = 1;
let down = false;

test.beforeEach(async () => {
  version = 1;
  down = false;
  server = createServer(async (req, res) => {
    if (down) return void req.socket.destroy();
    let path = decodeURIComponent(new URL(req.url!, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    try {
      const body = await readFile(join('dist', normalize(path)));
      res.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'text/plain', 'Cache-Control': 'no-store' });
      res.end(path === '/sw.js' ? `${body}\n// version ${version}` : body);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  await new Promise<void>(ok => server.listen(0, 'localhost', ok));
  site = `http://localhost:${(server.address() as AddressInfo).port}`;
});
test.afterEach(async () => {
  server.closeAllConnections();
  await new Promise(ok => server.close(ok));
});

const QUIZ = JSON.stringify({
  title: 'Offline test',
  questions: [
    { n: 1, q: 'What is $x^2$ when $x = 3$?', options: ['6', '9', '12', '3'], answer: 1 },
    { n: 2, q: 'پاکستان کا دارالحکومت کون سا ہے؟', options: ['کراچی', 'اسلام آباد', 'لاہور', 'پشاور'], answer: 1 },
  ],
});
const controlled = (page: Page) => page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 20_000 });
const bar = (page: Page) => page.locator('.update-bar');
async function startTest(page: Page) {
  await page.getByLabel(/paste questions/i).fill(QUIZ);
  await page.getByRole('button', { name: /read questions/i }).click();
  await page.getByRole('button', { name: /^continue$/i }).click();
  await page.getByRole('button', { name: /^start$/i }).click();
  await expect(page.locator('.question')).toHaveCount(2);
}
const publish = (page: Page) => {
  version++;
  return page.evaluate(async () => void (await (await navigator.serviceWorker.getRegistration())!.update()));
};
const waiting = (page: Page) => page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting, undefined, { timeout: 20_000 });

test('without internet: every page, old links, maths, Urdu and a ready-made test', async ({ page }) => {
  await page.goto(site + '/mcqs/');
  await controlled(page);
  await startTest(page);
  await expect(page.locator('.question .katex').first()).toBeVisible();
  await page.waitForFunction(async () => (await caches.has('mashq-urdu-font')) && (await (await caches.open('mashq-urdu-font')).keys()).length > 0);
  down = true;

  await page.reload();
  await expect(page.locator('.question')).toHaveCount(2);
  await expect(page.locator('.question .katex').first()).toBeVisible();
  expect(await page.evaluate(async () => (await document.fonts.load('16px "Noto Nastaliq Urdu"', 'پ')).length)).toBeGreaterThan(0);
  await page.locator('.question').first().getByRole('radio').nth(1).click();
  await page.locator('.end-bar .btn').click();
  await page.getByRole('button', { name: /submit anyway/i }).click();
  await expect(page.locator('.big-score')).toContainText('1');

  // Each address opens its own page, not the landing page for all of them.
  await page.goto(site + '/');
  await expect(page.getByRole('link', { name: 'Start practising' })).toBeVisible();
  await page.goto(site + '/mcqs/');
  await expect(page.getByLabel(/paste questions/i)).toBeVisible();
  await page.goto(site + '/help/');
  await expect(page.locator('h1')).toHaveText('Help');
  await page.goto(site + '/calculators/giki/');
  await expect(page.locator('.calculator .mark').first()).toBeVisible();

  const payload = lz.compressToEncodedURIComponent(JSON.stringify({ v: 1, t: 'Old link', q: [['What is 1 + 1?', ['1', '2'], 1]] }));
  await page.goto(site + '/#/s/' + payload);
  await expect(page.locator('h1')).toHaveText('Old link');
  expect(new URL(page.url()).pathname).toBe('/mcqs/');

  await page.goto(site + '/mcqs/#/library');
  await page.locator('.lib-item button').first().click();
  await expect(page).toHaveURL(/#\/quiz\//);
});

test('a new version waits for the end of a test, then for a tap, and keeps everything', async ({ page, context }) => {
  await page.goto(site + '/mcqs/');
  await controlled(page);
  await startTest(page);
  await page.locator('.question').first().getByRole('radio').nth(1).click();
  await page.evaluate(() => Object.assign(window, { sameLoad: true }));
  const sameLoad = (p: Page) => p.evaluate(() => 'sameLoad' in window);

  await publish(page);
  await waiting(page);
  await page.waitForTimeout(800);
  await expect(bar(page)).toHaveCount(0);

  // Refreshing in another tab doesn't reload this one either.
  const other = await context.newPage();
  await other.goto(site + '/mcqs/');
  await expect(bar(other)).toBeVisible({ timeout: 15_000 });
  await Promise.all([other.waitForEvent('load'), bar(other).getByRole('button', { name: 'Tap to refresh' }).click()]);
  await page.waitForTimeout(800);
  expect(await sameLoad(page)).toBe(true);
  await expect(bar(page)).toHaveCount(0);
  await expect(page.locator('.option.chosen')).toHaveCount(1);

  await page.locator('.end-bar .btn').click();
  await page.getByRole('button', { name: /submit anyway/i }).click();
  await expect(page.locator('.big-score')).toContainText('1');
  await expect(bar(page)).toBeVisible();
  expect(await sameLoad(page)).toBe(true);
  await Promise.all([page.waitForEvent('load'), bar(page).getByRole('button').click()]);
  await expect(page.locator('.big-score')).toContainText('1');
  expect(await sameLoad(page)).toBe(false);
  await page.waitForTimeout(3500);
  await expect(bar(page)).toHaveCount(0);
});
