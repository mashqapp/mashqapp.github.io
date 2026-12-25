import { expect, test, type Page } from '@playwright/test';

async function noSidewaysOverflow(page: Page) {
  const over = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    return [...document.querySelectorAll('body *')]
      .filter(e => !e.closest('.katex') && e.getBoundingClientRect().right > w + 1)
      .map(e => `${e.tagName}.${e.getAttribute('class')}`)
      .slice(0, 5);
  });
  expect(over).toEqual([]);
}

/** Physics (3 questions: two wrong, one skipped) and Chemistry (1 wrong), both finished on 1 December. A is always right. */
async function seed(page: Page) {
  await page.goto('/mcqs/#/');
  await page.getByLabel('Paste questions').waitFor();
  await page.evaluate(
    () =>
      new Promise<void>((ok, no) => {
        const when = new Date('2026-12-01T10:00:00').toISOString();
        const quiz = (id: string, subject: string, topic: string, n: number) => ({
          id, schema: 1, title: `${subject} set`, subject, created: when, updated: when,
          questions: Array.from({ length: n }, (_, i) => ({ n: i + 1, q: `${subject} question ${i + 1}?`, options: ['right', 'wrong', 'c', 'd'], answer: 0, type: 'mcq', topic })),
        });
        const attempt = (quiz_id: string, total: number, answers: object) => ({
          id: 'a-' + quiz_id, quiz_id, attempt: 1, mode: 'test', status: 'done', started: when, submitted: when, seconds: 60, total, graded: total, score: 0, order: Array.from({ length: total }, (_, i) => i), answers,
        });
        const req = indexedDB.open('mashq');
        req.onerror = () => no(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction(['quizzes', 'attempts'], 'readwrite');
          tx.objectStore('quizzes').put(quiz('phy', 'Physics', 'Waves', 3));
          tx.objectStore('quizzes').put(quiz('chem', 'Chemistry', 'Atoms', 1));
          tx.objectStore('attempts').put(attempt('phy', 3, { 0: { choice: 1 }, 1: { choice: 2 } }));
          tx.objectStore('attempts').put(attempt('chem', 1, { 0: { choice: 1 } }));
          tx.oncomplete = () => (req.result.close(), ok());
          tx.onerror = () => no(tx.error);
        };
      }),
  );
}

const day = (d: string) => new Date(`2026-12-${d}T10:00:00`);
/** Open a page as if it were that day. */
async function on(page: Page, d: string, url = '/mcqs/#/') {
  await page.clock.setFixedTime(day(d));
  await page.goto(url);
  await page.reload();
}
/** Answer every question on screen with this option, then hand in. */
async function answerAll(page: Page, option: number) {
  await expect(page).toHaveURL(/#\/take\//);
  await page.locator('.question').first().waitFor();
  for (const q of await page.locator('.question').all()) await q.getByRole('radio').nth(option).click();
  await page.locator('.end-bar .btn').click();
  await expect(page).toHaveURL(/#\/result\//);
}

test('mistakes from earlier tests come back after 1, 3 and 7 days, then leave', async ({ page }) => {
  await page.clock.setFixedTime(day('01'));
  await seed(page);
  await on(page, '01', '/#/result/a-phy');
  await expect(page.getByText('Wrong answers come back for review on their own.')).toBeVisible();
  await on(page, '01');
  await expect(page.getByRole('heading', { name: 'Your quizzes' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Your mistakes' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Due today' })).toHaveCount(0);

  for (const [d, next] of [['02', 'in 3 days'], ['05', 'in 7 days']]) {
    await on(page, d);
    await expect(page.getByText('3 questions you got wrong are ready to try again.')).toBeVisible();
    await noSidewaysOverflow(page);
    await page.getByRole('button', { name: 'Review 3 questions' }).click();
    await answerAll(page, 0);
    await expect(page.locator('.big-score')).toHaveText('3/3');
    await page.getByRole('link', { name: 'Back to your mistakes' }).click();
    await expect(page.getByText(`3 questions come back ${next}.`)).toBeVisible();
  }
  await on(page, '12');
  await page.getByRole('button', { name: 'Review 3 questions' }).click();
  await answerAll(page, 0);
  await page.goto('/#/mistakes');
  await expect(page.getByText('Nothing to work on right now.')).toBeVisible();
  // Reviews count as practice but never clutter the quiz list.
  await page.goto('/mcqs/#/');
  await expect(page.locator('.lib-item')).toHaveCount(2);
});

test('retest by subject, stop halfway and carry on; a wrong answer starts the wait again', async ({ page }) => {
  await page.clock.setFixedTime(day('01'));
  await seed(page);
  await on(page, '02', '/#/mistakes');
  await expect(page.getByRole('heading', { name: '3 questions to learn' })).toBeVisible();
  await page.getByLabel('Subject').selectOption({ label: 'Physics (2)' });
  await expect(page.locator('.mistake-list li')).toHaveCount(2);
  await noSidewaysOverflow(page);
  await page.getByText('At the end').click();
  await page.getByRole('button', { name: 'Retest 2 questions' }).click();
  await expect(page.locator('.question')).toHaveCount(2);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Physics mistakes');
  await page.getByRole('radio').first().click();
  await expect(page.locator('.feedback')).toHaveCount(0);

  await page.goto('/mcqs/#/');
  await expect(page.getByText('1 of 2 answered.')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await answerAll(page, 1);
  await page.getByRole('link', { name: 'Back to your mistakes' }).click();
  await expect(page.locator('.mistake-list li').filter({ hasText: 'Missed twice · due tomorrow' })).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Review 1 question' })).toBeVisible();
});

test('an unfinished retest can be dropped without losing any mistakes', async ({ page }) => {
  await page.clock.setFixedTime(day('01'));
  await seed(page);
  await on(page, '02', '/#/mistakes');
  await page.getByRole('button', { name: 'Retest 3 questions' }).click();
  await page.getByRole('radio').first().click();
  await page.goto('/#/mistakes');
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('button', { name: 'Drop it' }).click();
  await expect(page.getByRole('button', { name: 'Review 3 questions' })).toBeVisible();
});

test('correcting a key on a review’s results corrects the original and empties the bank', async ({ page }) => {
  await page.clock.setFixedTime(day('01'));
  await seed(page);
  await on(page, '02', '/#/mistakes');
  await page.getByLabel('Subject').selectOption({ label: 'Chemistry (1)' });
  await page.getByRole('button', { name: 'Retest 1 question' }).click();
  await answerAll(page, 1);
  await page.getByRole('button', { name: /key wrong/i }).click();
  await page.locator('.picking .option').nth(1).click();
  await expect(page.locator('.big-score')).toHaveText('1/1');
  await page.goto('/#/result/a-chem');
  await expect(page.locator('.big-score')).toHaveText('1/1');
  await page.goto('/#/mistakes');
  await expect(page.getByRole('heading', { name: '2 questions to learn' })).toBeVisible();
});

test('skipped questions are optional, and deleting a quiz removes its mistakes', async ({ page }) => {
  await page.clock.setFixedTime(day('01'));
  await seed(page);
  await on(page, '02', '/#/mistakes');
  await page.getByLabel('Count skipped questions as mistakes').check();
  await expect(page.getByRole('heading', { name: '4 questions to learn' })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Count skipped questions as mistakes')).toBeChecked();
  await page.goto('/mcqs/#/');
  await page.getByRole('button', { name: 'Delete Physics set' }).click();
  await expect(page.getByRole('dialog')).toContainText('results and mistakes');
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('A question you got wrong is ready to try again.')).toBeVisible();
});

test('the weak topics prompt holds the student’s own mistakes', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.clock.setFixedTime(day('01'));
  await seed(page);
  await on(page, '02', '/#/mistakes');
  await page.getByRole('button', { name: 'Copy prompt' }).click();
  await expect(page.getByText('Copied — paste it into your AI')).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('- Physics: Waves: 2');
  expect(text).toContain('Chemistry question 1?');
});
