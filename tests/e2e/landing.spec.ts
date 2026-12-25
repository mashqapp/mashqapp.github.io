import { expect, test, type Page } from '@playwright/test';
import lz from 'lz-string';

const QUIZ = JSON.stringify({
  title: 'Landing test',
  questions: [0, 1, 2].map(i => ({ n: i + 1, q: `Question ${i + 1}?`, options: ['First', 'Second', 'Third', 'Fourth'], answer: 1 })),
});
const resume = (page: Page) => page.locator('#resume');
async function start(page: Page) {
  await page.goto('/mcqs/');
  await page.getByLabel(/paste questions/i).fill(QUIZ);
  await page.getByRole('button', { name: /read questions/i }).click();
  await page.getByRole('button', { name: /^continue$/i }).click();
  await page.getByRole('button', { name: /^start$/i }).click();
  await expect(page.locator('.question').first()).toBeVisible();
  await page.locator('.question').first().getByRole('radio').nth(1).click();
  await expect(page.locator('.option.chosen')).toHaveCount(1);
  await page.waitForTimeout(300); // saved
}

test('the front page leads to the MCQs and the calculators', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Turn any AI’s questions into a real test');
  await expect(resume(page)).toBeHidden();
  await page.getByRole('link', { name: 'Start practising' }).click();
  await expect(page).toHaveURL(/\/mcqs\/$/);
  await expect(page.getByLabel(/paste questions/i)).toBeVisible();
  await page.getByRole('link', { name: 'Mashq home' }).click();
  await page.getByRole('link', { name: 'Open calculators' }).click();
  await expect(page).toHaveURL(/\/mcqs\/#\/aggregate$/);
  await expect(page.locator('h1')).toHaveText('Aggregate calculators');
  await page.goto('/#/');
  await expect(page.getByRole('link', { name: 'Start practising' })).toBeVisible();
});

test('the front page shows without any script, and loads nothing heavy', async ({ page, browser }) => {
  const plain = await browser.newPage({ javaScriptEnabled: false });
  await plain.goto(new URL('/', test.info().project.use.baseURL).href);
  await expect(plain.getByRole('link', { name: 'Start practising' })).toBeVisible();
  await plain.close();
  const files: string[] = [];
  page.on('request', r => files.push(new URL(r.url()).pathname));
  await page.goto('/', { waitUntil: 'networkidle' });
  expect(files.filter(f => /katex|\/db-|library/i.test(f))).toEqual([]);
  // Looking at the front page alone creates no database.
  expect(await page.evaluate(async () => (await indexedDB.databases()).length)).toBe(0);
});

test('each page has its own title and description', async ({ page }) => {
  const seen = new Set<string | null>();
  for (const url of ['/', '/mcqs/']) {
    await page.goto(url);
    seen.add(await page.title());
    seen.add(await page.locator('meta[name="description"]').getAttribute('content'));
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://mashqapp.github.io' + url);
  }
  expect(seen.size).toBe(4);
});

test('links from before the front page still work, and Back does not bounce', async ({ page }) => {
  const payload = lz.compressToEncodedURIComponent(JSON.stringify({ v: 1, t: 'Old link', q: [['What is 1 + 1?', ['1', '2'], 1]] }));
  await page.goto('/');
  await page.goto('/#/s/' + payload);
  await expect(page.locator('h1')).toHaveText('Old link');
  expect(new URL(page.url()).pathname + new URL(page.url()).hash).toBe('/mcqs/#/s/' + payload);
  await page.goBack();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.getByRole('link', { name: 'Start practising' })).toBeVisible();
});

test('an unfinished test can be continued from the front page and from its old address', async ({ page }) => {
  await start(page);
  const id = page.url().split('#/take/')[1];
  await page.goto('/#/take/' + id);
  await expect(page.locator('.option.chosen')).toHaveCount(1);

  await page.goto('/');
  await expect(resume(page)).toContainText('Landing test');
  await resume(page).getByRole('link', { name: 'Continue' }).click();
  await expect(page.locator('.option.chosen')).toHaveCount(1);
  const quiz = await page.evaluate(
    () =>
      new Promise<string>(ok => {
        const r = indexedDB.open('mashq');
        r.onsuccess = () => {
          const q = r.result.transaction('quizzes').objectStore('quizzes').getAllKeys();
          q.onsuccess = () => (r.result.close(), ok(String(q.result[0])));
        };
      }),
  );

  await page.locator('.end-bar .btn').click();
  await page.getByRole('button', { name: /submit anyway/i }).click();
  await expect(page.locator('.big-score')).toContainText('1');
  const result = new URL(page.url()).hash;
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Start practising' })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(resume(page)).toBeHidden();

  await page.goto('/' + result);
  await expect(page.locator('.big-score')).toContainText('1');
  await page.goto('/#/quiz/' + quiz);
  await expect(page.locator('h1')).toHaveText('Landing test');
});

test('the front page follows the theme and works by keyboard', async ({ page }) => {
  await page.goto('/mcqs/');
  await page.evaluate(() => localStorage.setItem('mashq.appearance', JSON.stringify({ theme: 'dark', size: 'm', look: 'notebook', skin: 'default' })));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-look', 'notebook');
  expect(await page.locator('meta[name="theme-color"]').getAttribute('content')).toBe('#171a26');
  for (const name of ['Mashq home', 'Settings', 'Start practising']) {
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name })).toBeFocused();
  }
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/mcqs\/$/);
});
