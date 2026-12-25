import { expect, test, type Page } from '@playwright/test';

const counts = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ quizzes: number; attempts: number }>(ok => {
        const r = indexedDB.open('mashq');
        r.onsuccess = () => {
          const tx = r.result.transaction(['quizzes', 'attempts']);
          const q = tx.objectStore('quizzes').count();
          const a = tx.objectStore('attempts').count();
          tx.oncomplete = () => (r.result.close(), ok({ quizzes: q.result, attempts: a.result }));
        };
      }),
  );
const offer = (page: Page) => page.locator('.offer');
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test('the guide runs from prompt to score, saves only the choices, and leaves no records', async ({ page }) => {
  await page.goto('/mcqs/');
  await offer(page).getByRole('link', { name: 'Show me' }).click();
  await noOverflow(page);
  await page.getByRole('button', { name: 'Copy prompt' }).click();
  await expect(page.locator('h1')).toBeFocused();
  await page.getByRole('button', { name: 'Paste the sample reply' }).click();
  await expect(page.getByLabel('The AI’s reply')).toHaveValue(/^Q1\./);
  await noOverflow(page);
  await page.getByRole('button', { name: 'Start the test' }).click();
  const q = page.locator('.questions > li');
  await expect(q).toHaveCount(3);
  await expect(page.locator('.katex').first()).toBeVisible();
  await noOverflow(page);
  await q.nth(0).getByRole('radio').nth(1).click(); // right
  await q.nth(1).getByRole('radio').nth(0).click(); // wrong
  await page.getByRole('button', { name: 'See my score' }).click();
  await expect(page.locator('.big-score')).toHaveText('1/3');
  await expect(page.locator('.guide-marked')).toContainText('You skipped it');
  const ink = (n: number) => page.locator('.guide-marked .verdict').nth(n).evaluate(e => getComputedStyle(e).color);
  expect(await ink(0)).not.toBe(await ink(1)); // right and wrong are different colours
  await noOverflow(page);

  await page.getByRole('combobox', { name: 'Exam' }).selectOption('pieas');
  await page.getByLabel('Physics', { exact: true }).check();
  await page.getByLabel('Chemistry', { exact: true }).check();
  await page.getByRole('button', { name: 'Start using Mashq' }).click();
  await expect(page.getByLabel(/paste questions/i)).toBeVisible();
  await expect(offer(page)).toHaveCount(0);
  expect(await counts(page)).toEqual({ quizzes: 0, attempts: 0 });

  await page.goto('/mcqs/#/ask');
  await expect(page.getByLabel('What do you want?')).toHaveValue('Physics, Chemistry');
  await expect(page.getByLabel('Exam style')).toHaveValue('pieas');
  await page.goto('/mcqs/#/progress');
  await expect(page.locator('main')).not.toContainText('1/3');
});

test('the guide can be turned down, skipped and opened again, and is not offered to people with quizzes', async ({ page }) => {
  await page.goto('/mcqs/');
  await offer(page).getByRole('button', { name: 'Not now' }).click();
  await expect(offer(page)).toHaveCount(0);
  await page.waitForTimeout(200);
  await page.reload();
  await expect(page.getByText('Nothing yet.')).toBeVisible();
  await expect(offer(page)).toHaveCount(0);

  await page.goto('/mcqs/#/settings');
  await page.getByRole('link', { name: 'See how Mashq works' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByLabel(/paste questions/i)).toBeVisible();
});

test('someone who already has a quiz is not offered the guide', async ({ page }) => {
  await page.goto('/mcqs/');
  await page.getByRole('button', { name: /try a sample/i }).click();
  await page.getByRole('button', { name: /^continue$/i }).click();
  await expect(page).toHaveURL(/#\/quiz\//);
  await page.goto('/mcqs/#/');
  await expect(page.locator('.lib-item')).toHaveCount(1);
  await expect(offer(page)).toHaveCount(0);
});

test('Home is in the header on every app page except during a test', async ({ page }) => {
  await page.goto('/mcqs/');
  const home = page.locator('.topbar').getByRole('link', { name: 'Home', exact: true });
  await expect(home).toHaveAttribute('aria-current', 'page');
  expect(await home.evaluate(e => getComputedStyle(e).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
  await page.evaluate(() => localStorage.setItem('mashq.appearance', JSON.stringify({ theme: 'light', size: 'xl', look: 'mashq', skin: 'default' })));
  await page.goto('/mcqs/#/settings');
  await page.reload();
  await expect(home).not.toHaveAttribute('aria-current', 'page');
  await noOverflow(page);
  const [logo, first] = await Promise.all([page.locator('.brand').boundingBox(), home.boundingBox()]);
  expect(logo!.x + logo!.width).toBeLessThanOrEqual(first!.x);
  expect(first!.width).toBeGreaterThanOrEqual(44);
  await home.click();
  await expect(page.getByLabel(/paste questions/i)).toBeVisible();

  await page.getByRole('button', { name: /try a sample/i }).click();
  await page.getByRole('button', { name: /^continue$/i }).click();
  await page.getByRole('button', { name: /^start$/i }).click();
  await expect(page.locator('.question').first()).toBeVisible();
  await expect(home).toHaveCount(0);
});
