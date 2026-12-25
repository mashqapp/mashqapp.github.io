import { expect, test, type Page } from '@playwright/test';

async function noSidewaysOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

test('a ready-made test opens, is saved once, and one part can be taken alone', async ({ page }) => {
  await page.goto('/mcqs/');
  await page.getByRole('link', { name: 'Browse tests' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Ready-made tests' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Mashq Tests' })).toBeVisible();

  // The test this part belongs to, whichever tests are listed before it.
  await page.locator('details', { hasText: 'Types of Numbers' }).locator('summary').click();
  await noSidewaysOverflow(page);
  await page.getByRole('button', { name: /^Types of Numbers/ }).click();
  await expect(page).toHaveURL(/#\/quiz\//);
  const part = page.url();
  await expect(page.getByRole('heading', { level: 1, name: 'Types of Numbers' })).toBeVisible();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.locator('.question').first()).toContainText('irrational');
  await page.locator('.question').first().getByRole('radio').nth(1).click();

  // Opening it again returns to the same saved copy, with the unfinished test.
  await page.goto('/#/library');
  // The test this part belongs to, whichever tests are listed before it.
  await page.locator('details', { hasText: 'Types of Numbers' }).locator('summary').click();
  await page.getByRole('button', { name: /^Types of Numbers/ }).click();
  await expect(page).toHaveURL(part);
  await expect(page.locator('.notice')).toBeVisible();

  await page.goto('/#/library');
  await page.getByRole('button', { name: 'Open Number Systems & Complex Numbers' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Number Systems & Complex Numbers' })).toBeVisible();
  await page.goto('/mcqs/#/');
  await expect(page.locator('.lib-item')).toHaveCount(2);
});
