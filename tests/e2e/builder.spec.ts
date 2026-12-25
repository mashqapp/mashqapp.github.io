import { expect, test, type Page } from '@playwright/test';

async function noSidewaysOverflow(page: Page) {
  const over = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    return [...document.querySelectorAll('body *')]
      .filter(e => !e.closest('.katex') && e.getBoundingClientRect().right > w + 1)
      .map(e => `${e.tagName}.${(e as HTMLElement).className}`)
      .slice(0, 5);
  });
  expect(over).toEqual([]);
}

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
});

test('practice set: choices change the prompt, 50 questions split into 2 parts, choices remembered', async ({ page }) => {
  await page.goto('/#/ask');
  await page.getByLabel('What do you want?').fill('Vectors for ECAT');
  await page.locator('.seg label', { hasText: /^50$/ }).click();
  await page.getByLabel('Exam style').selectOption('ecat');
  await expect(page.locator('.part')).toHaveCount(2);
  await noSidewaysOverflow(page);

  await page.locator('.part').nth(1).getByRole('button', { name: /^copy$/i }).click();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('Write questions Q26 to Q50');
  expect(text).toContain('Request: Vectors for ECAT');
  expect(text).toContain('Style: match the UET');
  await expect(page.locator('.part').nth(1)).toHaveClass(/done/);

  const open = page.locator('.part').first().getByRole('link', { name: /open in chatgpt/i });
  expect(await open.getAttribute('href')).toMatch(/^https:\/\/chatgpt\.com\/\?q=Th/);

  await page.reload();
  await expect(page.getByLabel('What do you want?')).toHaveValue('Vectors for ECAT');
  await expect(page.locator('.part')).toHaveCount(2);
});

test('full mock: NUST NET Engineering is 200 questions in 9 parts; replies import as one timed paper', async ({ page }) => {
  await page.goto('/#/ask');
  await page.getByRole('tab', { name: /full mock/i }).click();
  await page.getByRole('combobox', { name: /^Exam/ }).selectOption('nust-net');
  await page.getByRole('combobox', { name: /^Stream/ }).selectOption('engineering');
  await expect(page.locator('.blueprint tfoot')).toContainText('200');
  await expect(page.locator('.part')).toHaveCount(9);
  await noSidewaysOverflow(page);

  // Simulate the AI's replies to the 2 English parts only (a short paste), to check sections, title and timer.
  const reply = (from: number, to: number) =>
    '```\nSection: English\n\n' + Array.from({ length: to - from + 1 }, (_, k) => `Q${from + k}. Word ${from + k}?\nA) a\nB) b\nC) c\nD) d\nAnswer: A`).join('\n\n') + '\n```';
  await page.getByLabel(/paste the ai/i).fill(reply(161, 180) + '\n\nNext part:\n' + reply(181, 200));
  await page.getByRole('button', { name: /read questions/i }).click();
  await expect(page.locator('.title-input')).toHaveValue('NUST NET-style mock — Engineering');
  await expect(page.locator('.issue.major')).toContainText('Found 40 of the 200');
  await page.getByRole('button', { name: /^continue$/i }).click();
  await expect(page.locator('main')).toContainText('40 questions · 3:00:00 total');
});

test('double-check: corrections from the AI update the answer key', async ({ page }) => {
  await page.goto('/mcqs/');
  await page.getByLabel(/paste questions/i).fill('Q1. 2+2?\nA) 3\nB) 4\nC) 5\nD) 6\nAnswer: A\n\nQ2. 3+3?\nA) 6\nB) 7\nC) 8\nD) 9\nAnswer: A');
  await page.getByRole('button', { name: /read questions/i }).click();
  await page.getByRole('button', { name: /^continue$/i }).click();
  await page.getByRole('button', { name: /ask ai to double-check/i }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Check every answer');
  await page.locator('summary', { hasText: /corrections/i }).click();
  await page.getByLabel(/corrections back/i).fill('```\nQ1. 2+2?\nA) 3\nB) 4\nC) 5\nD) 6\nAnswer: B\nExplanation: 4.\n```');
  await page.getByRole('button', { name: /apply corrections/i }).click();
  await expect(page.locator('.toast', { hasText: 'Updated Q1' })).toBeVisible();

  // Take it: Q1's key is now B.
  await page.locator('.choice label', { hasText: 'Practice' }).click();
  await page.getByRole('button', { name: /^start$/i }).click();
  await page.locator('.question').first().getByRole('radio').nth(1).click();
  await expect(page.locator('.question').first().locator('.feedback.good')).toBeVisible();
});
