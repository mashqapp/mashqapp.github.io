import { expect, test, type Locator, type Page } from '@playwright/test';

const QUIZ = JSON.stringify({
  title: 'Paper test',
  sections: ['Maths', 'Physics'].map((name, s) => ({ name, questions: [0, 1, 2, 3].map(k => s * 4 + k).map(i => ({ n: i + 1, q: `Question ${i + 1}: what is $x^2$?`, options: ['First', 'Second', 'Third', 'Fourth'], answer: 1 })) })),
});
async function toStart(page: Page) {
  await page.goto('/mcqs/');
  await page.getByLabel(/paste questions/i).fill(QUIZ);
  await page.getByRole('button', { name: /read questions/i }).click();
  await page.getByRole('button', { name: /^continue$/i }).click();
}
async function open(page: Page) {
  await toStart(page);
  await page.locator('.pick-skin label', { hasText: 'Paper' }).click();
  await page.getByRole('button', { name: /^start$/i }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start the test' }).click();
  await expect(page.locator('.bubble').first()).toBeVisible();
}
const row = (page: Page, n: number) => page.getByRole('radiogroup', { name: `Question ${n}`, exact: true });
const bubble = (page: Page, n: number, i: number) => row(page, n).getByRole('radio').nth(i);
async function hold(page: Page, b: Locator, ms = 550) {
  await b.scrollIntoViewIfNeeded();
  // Clear of the sticky header and the strip below.
  await b.evaluate(e => !e.closest('.sheet') && e.scrollIntoView({ block: 'center' }));
  await b.hover();
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}
const inked = (page: Page) => page.locator('.bubble.inked');
const noSideways = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test('Paper: a hold fills a bubble, a tap does not, and ink is final, also after a reload', async ({ page }) => {
  await open(page);
  await noSideways(page);
  await hold(page, bubble(page, 1, 1), 100);
  await expect(page.locator('.toast')).toContainText('Press and hold');
  await expect(inked(page)).toHaveCount(0);

  await hold(page, bubble(page, 1, 1));
  await expect(bubble(page, 1, 1)).toBeChecked();
  const shape = await page.locator('.ink').first().getAttribute('d');
  await hold(page, bubble(page, 1, 2)); // another option
  await hold(page, bubble(page, 1, 1)); // the same one, to clear it
  await expect(page.locator('.toast', { hasText: 'can’t be changed' })).toBeVisible();
  await expect(inked(page)).toHaveCount(1);

  await page.waitForTimeout(300);
  await page.reload();
  await expect(bubble(page, 1, 1)).toBeChecked();
  expect(await page.locator('.ink').first().getAttribute('d')).toBe(shape);
  await hold(page, bubble(page, 1, 0));
  await expect(bubble(page, 1, 0)).not.toBeChecked();
  await expect(bubble(page, 1, 1)).toBeChecked();
});

test('Paper: moving away before the bubble is full leaves no ink', async ({ page }) => {
  await open(page);
  const b = bubble(page, 1, 1);
  await b.scrollIntoViewIfNeeded();
  await b.hover();
  await page.mouse.down();
  await page.mouse.move(0, 0, { steps: 3 });
  await page.waitForTimeout(550);
  await page.mouse.up();
  await expect(inked(page)).toHaveCount(0);
});

test('Paper: from the keyboard, the same key twice', async ({ page }) => {
  await open(page);
  await page.keyboard.press('b');
  await expect(page.locator('.toast')).toContainText('Press B again');
  await expect(inked(page)).toHaveCount(0);
  await page.keyboard.press('c'); // changed my mind: C now waits
  await page.keyboard.press('b');
  await expect(inked(page)).toHaveCount(0);
  await page.keyboard.press('b');
  await expect(bubble(page, 1, 1)).toBeChecked();
  await page.keyboard.press('c');
  await page.keyboard.press('c');
  await expect(bubble(page, 1, 1)).toBeChecked();
  // Tab and Enter work the same way.
  await bubble(page, 2, 0).focus();
  await page.keyboard.press('Enter');
  await expect(inked(page)).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(bubble(page, 2, 0)).toBeChecked();
});

test('Paper: another look in Settings does not get round the rule, and Paper does not take over other tests', async ({ page }) => {
  await open(page);
  await hold(page, bubble(page, 1, 1));
  await page.waitForTimeout(300);
  const url = page.url();
  const look = async (name: string) => {
    await page.goto('/mcqs/#/settings');
    await page.locator('.pick-skin label', { hasText: name }).click();
    await page.waitForTimeout(200);
  };
  await look('Same as the site');
  await page.goto(url);
  await expect(page.locator('.skin-paper')).toBeVisible();
  await expect(bubble(page, 1, 1)).toBeChecked();

  await toStart(page);
  await page.getByRole('button', { name: /^start/i }).last().click();
  await expect(page.locator('.option').first()).toBeVisible();
  const plain = page.url();
  await look('Paper');
  await page.goto(plain);
  await expect(page.locator('.skin-default .option').first()).toBeVisible();
});

test('Paper is always a test, and explains itself once', async ({ page }) => {
  await toStart(page);
  await page.locator('.choice label', { hasText: 'Practice' }).click();
  await page.locator('.pick-skin label', { hasText: 'Paper' }).click();
  await expect(page.getByRole('radio', { name: /^Test/ })).toBeChecked();
  await expect(page.getByRole('radio', { name: /^Practice/ })).toBeDisabled();
  await page.getByRole('button', { name: /^start$/i }).click();
  await expect(page.getByRole('dialog')).toContainText('can’t change or clear');
  await noSideways(page);
  await page.getByRole('button', { name: 'Start the test' }).click();
  await hold(page, bubble(page, 1, 0));
  await expect(page.locator('.feedback')).toHaveCount(0);
  await page.locator('.end-bar .btn').click();
  await page.getByRole('button', { name: /submit anyway/i }).click();
  await expect(page.locator('.big-score')).toContainText('0');
  await expect(page.locator('.score')).not.toContainText('Practice');
  await page.getByRole('button', { name: 'Retake' }).click();
  // The student's own choice is still there for other looks.
  await page.getByRole('button', { name: /^start$/i }).click();
  await expect(page.locator('.bubble').first()).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('Paper: the answer sheet is beside the questions on wide screens, under each question on small ones', async ({ page }) => {
  await open(page);
  const wide = page.viewportSize()!.width >= 900;
  await expect(page.locator('.sheet')).toHaveCount(wide ? 1 : 0);
  await expect(page.locator('.question .bubble')).toHaveCount(wide ? 0 : 32);
  await expect(page.locator('.bubble')).toHaveCount(32);
  if (!wide) return;
  await page.getByRole('button', { name: 'Go to question 7' }).click();
  await expect(page.locator('.sheet-row.at .sheet-n')).toHaveText('7');
  await page.keyboard.press('a');
  await page.keyboard.press('a');
  await expect(bubble(page, 7, 0)).toBeChecked();
});

test('Paper: a retest of mistakes in Test mode is on paper too, with the rule first', async ({ page }) => {
  await toStart(page);
  await page.getByRole('button', { name: /^start$/i }).click();
  await page.locator('.question').first().getByRole('radio').first().click(); // wrong
  await page.locator('.end-bar .btn').click();
  await page.getByRole('button', { name: /submit anyway/i }).click();
  await expect(page.locator('.big-score')).toBeVisible();
  await page.goto('/mcqs/#/settings');
  await page.locator('.pick-skin label', { hasText: 'Paper' }).click();
  await page.waitForTimeout(200);
  await page.goto('/mcqs/#/mistakes');
  await page.locator('.seg label', { hasText: 'At the end' }).click();
  await page.locator('.retest-pick ~ .btn').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start the test' }).click();
  await expect(page.locator('.skin-paper .bubble').first()).toBeVisible();
});

test('a quiz prints as questions, an answer sheet, and the key on its own page', async ({ page }) => {
  await toStart(page);
  await page.getByRole('link', { name: 'Print' }).click();
  await expect(page.locator('.print-sheet')).toHaveCount(3);
  await expect(page.locator('.omr li')).toHaveCount(8);
  await expect(page.locator('.print-key li').first()).toHaveText('1 B');
  await noSideways(page);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.topbar')).toBeHidden();
  await expect(page.getByRole('button', { name: /print or save/i })).toBeHidden();
  const breaks = await page.locator('.print-sheet').evaluateAll(els => els.map(e => getComputedStyle(e).breakBefore));
  expect(breaks).toEqual(['auto', 'page', 'page']);
  await page.emulateMedia({ media: 'screen' });
  await page.getByLabel('Include the answer key').uncheck();
  await expect(page.locator('.print-key')).toHaveCount(0);
});

test('sounds are off until turned on; a high score is celebrated once', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __tones: number };
    w.__tones = 0;
    const real = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      w.__tones++;
      return real.call(this);
    };
  });
  const tones = () => page.evaluate(() => (window as unknown as { __tones: number }).__tones);
  const answerAll = async () => {
    await page.getByRole('button', { name: /^start$/i }).click();
    await expect(page.locator('.skin .option').first()).toBeVisible();
    for (let i = 0; i < 8; i++) await page.locator('.question').nth(i).getByRole('radio').nth(1).click();
    await page.locator('.end-bar .btn').click();
    await expect(page.locator('.big-score')).toContainText('8');
  };
  await toStart(page);
  await answerAll();
  await expect(page.locator('.cheer')).toContainText('Excellent score');
  expect(await tones()).toBe(0);
  await noSideways(page);
  await page.reload();
  await expect(page.locator('.big-score')).toBeVisible();
  await expect(page.locator('.cheer')).toHaveCount(0);

  await page.goto('/mcqs/#/settings');
  await page.getByLabel('Play sounds in tests').check();
  await expect.poll(tones).toBeGreaterThan(0);
  await page.reload();
  await expect(page.getByLabel('Play sounds in tests')).toBeChecked();
});
