import { expect, test, type Page } from '@playwright/test';

/** Fails if anything sticks out sideways (KaTeX clips its own glyph paths on purpose, so those are ignored). */
async function expectNoSidewaysOverflow(page: Page) {
  const over = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    return [...document.querySelectorAll('body *')]
      .filter(e => !e.closest('.katex') && e.getBoundingClientRect().right > w + 1)
      .slice(0, 5)
      .map(e => `${e.tagName}.${(e as HTMLElement).className}`);
  });
  expect(over, 'elements wider than the screen').toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => document.documentElement.clientWidth));
}

test('sample → import → test → reload → submit → results', async ({ page }) => {
  await page.goto('/mcqs/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expectNoSidewaysOverflow(page);

  await page.getByRole('button', { name: /try a sample/i }).click();
  await expect(page).toHaveURL(/#\/import/);
  await expect(page.locator('.issue.major')).toHaveCount(1); // the sample's deliberate missing answer
  await expectNoSidewaysOverflow(page);

  await page.getByRole('button', { name: /^continue$/i }).click();
  await expect(page).toHaveURL(/#\/quiz\//);
  await expectNoSidewaysOverflow(page);
  await page.getByRole('button', { name: /^start$/i }).click();
  await expect(page).toHaveURL(/#\/take\//);

  const q = page.locator('.question');
  await expect(q).toHaveCount(6);
  // Maths renders once the maths renderer has loaded on demand.
  await expect(q.nth(0).locator('.q-text .katex')).toHaveCount(1);
  await expect(page.locator('.tex-pending')).toHaveCount(0);
  await q.nth(0).getByRole('radio').nth(1).click(); // right
  await q.nth(1).getByRole('radio').nth(0).click(); // wrong
  await q.nth(2).getByRole('radio').nth(2).click(); // right
  await expect(page.locator('.option.chosen')).toHaveCount(3);
  await expectNoSidewaysOverflow(page);

  // Answers survive a reload.
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.locator('.option.chosen')).toHaveCount(3);

  // Tap again clears a choice.
  await q.nth(2).getByRole('radio').nth(2).click();
  await expect(page.locator('.option.chosen')).toHaveCount(2);
  await q.nth(2).getByRole('radio').nth(2).click();

  await page.locator('.end-bar .btn').click();
  await page.getByRole('button', { name: /submit anyway/i }).click();
  await expect(page).toHaveURL(/#\/result\//);
  await expect(page.locator('.big-score')).toContainText('2');
  await expect(page.locator('.big-score')).toContainText('/5');
  await expectNoSidewaysOverflow(page);

  // The quiz is in the library afterwards.
  await page.goto('/mcqs/#/');
  await expect(page.locator('.lib-item')).toHaveCount(1);
});

test('nothing readable is blocked with a fix-it button', async ({ page }) => {
  await page.goto('/mcqs/');
  await page.getByLabel(/paste questions/i).fill('hello, this is not a quiz');
  await page.getByRole('button', { name: /read questions/i }).click();
  await expect(page.locator('.issue.block')).toHaveCount(1);
  await expect(page.getByRole('button', { name: /copy issue for ai/i })).toBeVisible();
});

test('practice mode reveals the answer straight away', async ({ page }) => {
  await page.goto('/mcqs/');
  await page.getByRole('button', { name: /try a sample/i }).click();
  await page.getByRole('button', { name: /^continue$/i }).click();
  await page.locator('.choice label', { hasText: 'Practice' }).click();
  await page.getByRole('button', { name: /^start$/i }).click();
  const first = page.locator('.question').first();
  await first.getByRole('radio').first().click();
  await expect(first.locator('.feedback.bad')).toBeVisible();
  await expect(first.locator('.option.right')).toHaveCount(1);
});

test('Urdu questions read right-to-left in Nastaliq', async ({ page }) => {
  await page.goto('/mcqs/');
  await page.getByRole('button', { name: /try a sample/i }).click();
  await page.getByRole('button', { name: /^continue$/i }).click();
  await page.getByRole('button', { name: /^start$/i }).click();
  const urdu = page.locator('.question').nth(4).locator('.q-text');
  await expect(urdu).toHaveClass(/\bur\b/);
  expect(await urdu.evaluate(e => getComputedStyle(e).direction)).toBe('rtl');
  expect(await urdu.evaluate(e => getComputedStyle(e).fontFamily)).toContain('Noto Nastaliq Urdu');
});

test('settings: theme and text size stick after a reload', async ({ page }) => {
  await page.goto('/#/settings');
  await page.locator('.seg label', { hasText: /^Dark$/ }).click();
  await page.locator('.seg label', { hasText: /^Large$/ }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-size', 'l');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe('rgb(12, 22, 18)');
});

test('report a problem copies details without quiz content', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/#/settings');
  await page.getByRole('button', { name: /report a problem/i }).click();
  await expect(page.locator('.toast')).toContainText(/copied/i);
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('Mashq problem report');
  expect(text).toContain('Version:');
});
