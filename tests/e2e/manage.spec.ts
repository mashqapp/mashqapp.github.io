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

const block = (from: number, to: number, topic = 'Question') =>
  Array.from({ length: to - from + 1 }, (_, k) => `Q${from + k}. ${topic} number ${from + k}?\nA) first ${from + k}\nB) second\nC) third\nD) fourth\nAnswer: A`).join('\n\n');

/** Paste → import → the quiz's start page. */
async function save(page: Page, text: string, title?: string) {
  await page.goto('/mcqs/#/');
  await page.getByLabel('Paste questions').fill(text);
  await page.getByRole('button', { name: 'Read questions' }).click();
  if (title) await page.locator('.title-input').fill(title);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page).toHaveURL(/#\/quiz\//);
}
const start = (page: Page) => page.getByRole('button', { name: /^Start( a new attempt)?$/ }).click();
const pick = (page: Page, question: number, option: number) => page.locator('.question').nth(question).getByRole('radio').nth(option).click();
async function submit(page: Page) {
  await page.locator('.end-bar .btn').click();
  const anyway = page.getByRole('button', { name: 'Submit anyway' });
  if (await anyway.isVisible()) await anyway.click();
  await expect(page).toHaveURL(/#\/result\//);
}

test('part 2 joins the quiz; an unfinished test carries on unchanged', async ({ page }) => {
  await save(page, block(1, 3));
  const quizUrl = page.url();
  await start(page);
  await pick(page, 0, 0);
  await page.goto(quizUrl);

  await page.locator('summary', { hasText: 'Add more questions' }).click();
  await page.getByRole('textbox', { name: 'Add more questions' }).fill(block(4, 6));
  await page.getByRole('button', { name: 'Add to quiz' }).click();
  await expect(page.locator('.toast', { hasText: 'Added 3 questions' })).toBeVisible();
  await expect(page.locator('main')).toContainText('6 questions');
  await noSidewaysOverflow(page);

  await page.getByRole('button', { name: 'Resume it' }).click();
  await expect(page.locator('.question')).toHaveCount(3);
  await expect(page.locator('.option.chosen')).toHaveCount(1);
  await submit(page);
  await expect(page.locator('.big-score')).toHaveText('1/3');

  await page.goto(quizUrl);
  await start(page);
  await expect(page.locator('.question')).toHaveCount(6);
});

test('+4/−1 marks; a new key re-scores and can be undone; a question can be left out', async ({ page }) => {
  await save(page, block(1, 4));
  const quizUrl = page.url();
  await page.getByLabel('Marking').selectOption({ label: '+4 right, −1 wrong' });
  await start(page);
  await pick(page, 0, 0); // right
  await pick(page, 1, 1); // wrong
  await submit(page);
  await expect(page.locator('.big-score')).toHaveText('1/4');
  await expect(page.locator('.marks')).toContainText('3 / 16 marks');

  const second = page.locator('.question').nth(1);
  await second.getByRole('button', { name: 'Answer key wrong?' }).click();
  await noSidewaysOverflow(page);
  await second.locator('.option').nth(1).hover();
  expect(await second.locator('.option').nth(0).evaluate(e => getComputedStyle(e).getPropertyValue('--tint').trim())).not.toBe('');
  await second.locator('.option').nth(1).click();
  await expect(page.locator('.big-score')).toHaveText('2/4');
  await expect(page.locator('.marks')).toContainText('8 / 16 marks');
  await second.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.marks')).toContainText('3 / 16 marks');

  await second.getByRole('button', { name: 'Answer key wrong?' }).click();
  await second.getByRole('button', { name: /don’t count it/ }).click();
  await expect(page.locator('.big-score')).toHaveText('1/3');
  await expect(page.locator('.marks')).toContainText('4 / 12 marks');
  await page.reload();
  await expect(page.locator('.marks')).toContainText('4 / 12 marks');

  // The finished attempt keeps the marking it was taken with.
  const resultUrl = page.url();
  await page.goto(quizUrl);
  await page.getByLabel('Marking').selectOption({ label: '1 mark each, no negative marking' });
  await page.goto(resultUrl);
  await expect(page.locator('.marks')).toContainText('4 / 12 marks');
});

test('an ECAT mock brings its marking along', async ({ page }) => {
  await page.goto('/#/ask');
  await page.getByRole('tab', { name: /full mock/i }).click();
  await page.getByRole('combobox', { name: /^Exam/ }).selectOption('ecat');
  await page.getByLabel(/paste the ai/i).fill(block(1, 3));
  await page.getByRole('button', { name: 'Read questions' }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByLabel('Marking').locator('option:checked')).toHaveText('ECAT-style: 4 marks each, no negative marking');
  await noSidewaysOverflow(page);
  await start(page);
  await pick(page, 0, 0);
  await submit(page);
  await expect(page.locator('.marks')).toContainText('4 / 12 marks');
});

test('a correction in another tab reaches an open test without losing answers', async ({ page, context }) => {
  await save(page, 'Q1. Capital of Pakistan?\nA) Lahore\nB) Karachi\nC) Islamabad\nD) Quetta\nAnswer: A\n\n' + block(2, 3));
  const quizUrl = page.url();
  await start(page);
  await pick(page, 0, 2); // Islamabad

  const other = await context.newPage();
  await other.goto(quizUrl);
  await other.locator('summary', { hasText: /corrections/i }).click();
  await other.getByLabel(/corrections back/i).fill('Q1. Capital of Pakistan?\nA) Islamabad\nB) Lahore\nC) Karachi\nD) Quetta\nAnswer: A');
  await other.getByRole('button', { name: 'Apply corrections' }).click();
  await expect(other.locator('.toast', { hasText: 'Updated Q1' })).toBeVisible();

  const first = page.locator('.question').first();
  await expect(first.getByRole('radio').first()).toContainText('Islamabad');
  await expect(first.locator('.option.chosen')).toContainText('Islamabad');
  await submit(page);
  await expect(page.locator('.big-score')).toHaveText('1/3');
});

test('rename and set a subject; the library groups and searches', async ({ page }) => {
  await save(page, block(1, 2, 'Vectors'), 'First set');
  await page.getByRole('button', { name: 'Edit details' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Vectors drill');
  await dialog.getByLabel('Subject').fill('Physics');
  await dialog.getByLabel('Topics').fill('Motion, Forces');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vectors drill');
  await expect(page.locator('main')).toContainText('Physics · Motion · Forces');

  await page.goto('/mcqs/#/');
  await expect(page.locator('.lib-item')).toHaveCount(1);
  await expect(page.locator('.lib-group-h')).toHaveCount(0);
  await expect(page.getByRole('searchbox')).toHaveCount(0);

  await save(page, block(1, 2, 'Bonds'), 'Loose set');
  await save(page, block(1, 2, 'Cells'), 'Another set');
  await page.goto('/mcqs/#/');
  await expect(page.locator('.lib-group-h')).toHaveText(['Physics', 'Other']);
  await expect(page.getByRole('searchbox')).toHaveCount(0); // three quizzes: nothing to search yet

  await save(page, block(1, 2, 'Verbs'), 'A very long quiz title that has to wrap on a small phone without pushing the buttons off');
  await page.goto('/mcqs/#/');
  await noSidewaysOverflow(page);
  const search = page.getByRole('searchbox', { name: 'Search your quizzes' });
  await search.fill('motion');
  await expect(page.locator('.lib-item')).toHaveCount(1);
  await expect(page.locator('.lib-item')).toContainText('Vectors drill');
  await search.fill('zzz');
  await expect(page.locator('main')).toContainText('No quizzes match.');
  await search.fill('');
  await expect(page.locator('.lib-item')).toHaveCount(4);
});
