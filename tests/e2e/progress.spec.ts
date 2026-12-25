import { readFileSync } from 'node:fs';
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

/** A 40-question NUST mock with three finished attempts (two days ago, yesterday, today) and some school marks. */
async function seed(page: Page, { marks = false } = {}) {
  await page.goto('/mcqs/#/');
  await page.getByLabel('Paste questions').waitFor();
  await page.evaluate(
    ([marks]) =>
      new Promise<void>((ok, no) => {
        const sections = ['Mathematics', 'Physics', 'Chemistry', 'English'];
        const topics = ['Number Systems and Complex Numbers', 'Waves', 'Atomic Structure', 'Grammar'];
        const questions = Array.from({ length: 40 }, (_, i) => ({
          n: i + 1, q: `Secret question ${i + 1}?`, options: ['secret right', 'secret wrong', 'c', 'd'], answer: 0, type: 'mcq',
          section: sections[Math.floor(i / 10)], topic: topics[Math.floor(i / 10)],
        }));
        const day = (back: number) => {
          const d = new Date();
          d.setDate(d.getDate() - back);
          d.setHours(0, 5, 0, 0);
          return d.toISOString();
        };
        // Physics is the weak subject. Question 3 is slow but right, question 12 fast but wrong.
        const attempt = (n: number, back: number, wrong: (i: number) => boolean) => ({
          id: 'a' + n, quiz_id: 'mock', attempt: n, mode: 'test', status: 'done', started: day(back), submitted: day(back), total: 40, graded: 40, seconds: 1300,
          score: questions.filter((_, i) => !wrong(i)).length,
          order: questions.map((_, i) => i),
          answers: Object.fromEntries(questions.map((_, i) => [i, { choice: wrong(i) ? 1 : 0, at_sec: (i + 1) * 30, time_sec: i === 2 ? 95 : i === 11 ? 5 : 30 }])),
        });
        const req = indexedDB.open('mashq');
        req.onerror = () => no(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction(['quizzes', 'attempts', 'kv'], 'readwrite');
          const now = new Date().toISOString();
          tx.objectStore('quizzes').put({ id: 'mock', schema: 1, title: 'NUST NET-style mock 1', exam: 'nust-net', questions, created: now, updated: now });
          tx.objectStore('attempts').put(attempt(1, 2, i => i % 2 === 0));
          tx.objectStore('attempts').put(attempt(2, 1, i => i % 3 === 0));
          tx.objectStore('attempts').put(attempt(3, 0, i => (i >= 11 && i < 18) || i === 25));
          if (marks) tx.objectStore('kv').put({ key: 'aggregate', value: { marks: { ssc: { got: '1000', of: '1100' }, hssc: { got: '990', of: '1100' } }, tests: {}, routes: {} } });
          tx.oncomplete = () => (req.result.close(), ok());
          tx.onerror = () => no(tx.error);
        };
      }),
    [marks],
  );
}

test('a result shows subjects, the weak spot, pace and the trend', async ({ page }) => {
  await seed(page);
  await page.goto('/#/result/a3');
  await expect(page.locator('.big-score')).toHaveText('32/40');
  const physics = page.locator('.bars').first().getByRole('listitem').filter({ hasText: 'Physics' });
  await expect(physics).toContainText('3/10 · 30%');
  await expect(physics).toContainText('25% of the paper');
  await expect(page.getByText('Work on Waves. You got 3 of 10 right there')).toBeVisible();

  await page.getByRole('button', { name: 'Show slow ones' }).click();
  await expect(page.locator('.review > li')).toHaveCount(1);
  await expect(page.locator('.review > li')).toContainText('Secret question 3?');
  await expect(page.locator('.review .q-time')).toContainText('1:35');
  await page.getByRole('button', { name: 'Show fast ones' }).click();
  await expect(page.locator('.review > li')).toContainText('Secret question 12?');

  await expect(page.getByText('15 points higher than the attempt before.')).toBeVisible();
  await expect(page.locator('.trend .dot')).toHaveCount(3);
  await noSidewaysOverflow(page);
  await page.getByText('All 3 attempts').click();
  await page.locator('.attempts').getByRole('link', { name: /Attempt 1/ }).click();
  await expect(page).toHaveURL(/#\/result\/a1$/);
  await expect(page.getByText('This was your first attempt at this quiz.')).toBeVisible();
});

test('the weak spot fills in the prompt builder', async ({ page }) => {
  await seed(page);
  await page.goto('/#/result/a3');
  await page.getByRole('button', { name: 'Get Waves questions' }).click();
  await expect(page).toHaveURL(/#\/ask$/);
  await expect(page.getByLabel('What do you want?')).toHaveValue('Waves');
});

test('the time spent on each answer is saved during a test', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-24T10:00:00') });
  await seed(page);
  await page.goto('/#/quiz/mock');
  await page.getByRole('button', { name: /^Start/ }).click();
  await expect(page.locator('.question')).toHaveCount(40);
  await page.clock.runFor(20_000);
  await page.locator('.question').nth(0).getByRole('radio').first().click();
  await page.clock.runFor(45_000);
  await page.locator('.question').nth(1).getByRole('radio').first().click();
  await page.locator('.end-bar .btn').click();
  await page.getByRole('button', { name: /submit anyway/i }).click();
  await expect(page).toHaveURL(/#\/result\//);
  await expect(page.locator('.review .q-time')).toHaveCount(2);
  const times = (await page.locator('.review .q-time').allInnerTexts()).map(s => s.trim().split(/\s/).pop());
  expect(['0:19', '0:20', '0:21']).toContain(times[0]);
  expect(['0:44', '0:45', '0:46']).toContain(times[1]);
});

test('progress adds up finished tests and never mentions a missed day', async ({ page }) => {
  await page.goto('/#/progress');
  await expect(page.getByText('Finish a test and your progress shows up here.')).toBeVisible();
  await seed(page);
  await page.reload();
  await page.getByRole('link', { name: 'See your progress' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Progress' })).toBeVisible();
  await expect(page.locator('.totals')).toContainText('120');
  await expect(page.locator('.totals')).toContainText('days in a row');
  await expect(page.locator('.goal-count')).toHaveText('40 of 20 questions');
  await expect(page.getByText('Goal reached')).toBeVisible();
  await expect(page.locator('.week li')).toHaveCount(7);
  await expect(page.locator('main')).not.toContainText(/missed|lost|broke/i);
  await noSidewaysOverflow(page);

  await page.getByLabel('Daily goal').selectOption('50');
  await page.reload();
  await expect(page.locator('.goal-count')).toHaveText('40 of 50 questions');
  await expect(page.getByText('10 more to reach today’s goal.')).toBeVisible();
});

test('a calculator works out the aggregate, remembers marks and shares them', async ({ page }) => {
  await page.goto('/mcqs/#/');
  await page.getByRole('link', { name: 'Open calculators' }).click();
  await page.getByRole('link', { name: 'NUST' }).click();
  const part = (name: string) => page.getByRole('group', { name: new RegExp('^' + name.replace(/[()]/g, '\\$&')) });
  await expect(part('NET').getByLabel('Out of')).toHaveValue('200');
  await part('NET').getByLabel('Marks').fill('140');
  await part('FSc (HSSC)').getByLabel('Marks').fill('1190');
  await part('FSc (HSSC)').getByLabel('Out of').fill('1100');
  await expect(page.getByRole('alert')).toHaveText('Marks can’t be more than the total.');
  await part('FSc (HSSC)').getByLabel('Marks').fill('990');
  await part('Matric (SSC)').getByLabel('Marks').fill('1045');
  await expect(page.getByText('Fill in every box')).toBeVisible();
  await part('Matric (SSC)').getByLabel('Out of').fill('1100');
  await expect(page.locator('.big-score')).toHaveText('75.50%');
  await expect(page.getByRole('link', { name: 'NUST merit criteria' })).toHaveAttribute('href', /^https:\/\/nust\.edu\.pk\//);
  await noSidewaysOverflow(page);

  await page.goto('/#/aggregate/mdcat');
  await expect(part('Matric (SSC)').getByLabel('Marks')).toHaveValue('1045');
  await part('MDCAT').getByLabel('Marks').fill('126');
  await expect(page.locator('.big-score')).toHaveText('80.50%');
  await page.goto('/#/aggregate/pieas');
  await expect(page.getByLabel('Percentile')).toBeVisible();
  await page.getByText('O/A Level').click();
  await expect(part('O Level equivalence')).toBeVisible();
});

test('a formula that is not confirmed is not published', async ({ page }) => {
  await page.goto('/#/aggregate/ecat');
  await expect(page.getByRole('heading', { name: 'Not confirmed yet' })).toBeVisible();
  await expect(page.locator('input')).toHaveCount(0);
});

test('a mock shows what it means for the aggregate', async ({ page }) => {
  await seed(page);
  await page.goto('/#/result/a3');
  await expect(page.getByRole('link', { name: 'Enter my marks' })).toHaveAttribute('href', '#/aggregate/nust-net');
  await seed(page, { marks: true });
  await page.goto('/#/result/a3');
  // 80 × 0.75 + 90 × 0.15 + 90.91 × 0.10
  await expect(page.getByText('your NUST aggregate would be about 82.6%.')).toBeVisible();
});

test('the score picture is a 1080 × 1920 PNG', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined }));
  await seed(page);
  await page.goto('/#/result/a3');
  await page.getByRole('button', { name: 'Share score' }).click();
  const img = page.getByRole('img', { name: 'Score card: NUST NET-style mock 1, 80 percent' });
  await expect(img).toBeVisible();
  await noSidewaysOverflow(page);
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save picture' }).click()]);
  expect(file.suggestedFilename()).toBe('mashq-score.png');
  const png = readFileSync((await file.path())!);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1920]);
  await page.keyboard.press('Escape');
  await expect(img).toBeHidden();
});

test('the score picture gets no question or answer text', async ({ page }) => {
  await page.addInitScript(() => {
    const drawn: string[] = ((window as unknown as { drawn: string[] }).drawn = []);
    const real = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (s: string, ...rest: [number, number]) {
      drawn.push(s);
      return real.call(this, s, ...rest);
    };
  });
  await seed(page);
  await page.goto('/#/result/a3');
  await page.getByRole('button', { name: 'Share score' }).click();
  await expect(page.locator('.score-card img')).toBeVisible();
  const drawn = await page.evaluate(() => (window as unknown as { drawn: string[] }).drawn.join('\n'));
  expect(drawn).toContain('80%');
  expect(drawn).toContain('32 of 40 correct');
  expect(drawn).toContain('Physics');
  expect(drawn).not.toMatch(/secret/i);
});
