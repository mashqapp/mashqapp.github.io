import { expect, test, type Page } from '@playwright/test';

const QUIZ = JSON.stringify({
  title: 'Skin test',
  time_limit: 10800, // three hours: the widest clock
  sections: ['Maths', 'Physics'].map((name, s) => ({ name, questions: [0, 1, 2, 3].map(k => s * 4 + k).map(i => ({
    n: i + 1,
    q: i === 5 ? 'Which value solves $$x^2 + \\frac{1}{x+1} + \\frac{1}{x+2} + \\frac{1}{x+3} + \\frac{1}{x+4} = 0$$ when it is long?' : `Question number ${i + 1}: which one is right?`,
    options: ['First', 'Second', 'Third', 'Fourth'],
    answer: 1,
  })) })),
});

// The notebook test page is the Notebook theme with the test look "Same as the site".
async function open(page: Page, skin: 'Notebook' | 'NUST-like', mode = 'Test') {
  if (skin === 'Notebook') await setNotebook(page);
  await page.goto('/mcqs/');
  await page.getByLabel(/paste questions/i).fill(QUIZ);
  await page.getByRole('button', { name: /read questions/i }).click();
  await page.getByRole('button', { name: /^continue$/i }).click();
  await page.locator('.choice label', { hasText: mode }).first().click();
  await page.locator('.pick-skin label', { hasText: skin === 'Notebook' ? 'Same as the site' : skin }).click();
  await page.getByRole('button', { name: /^start$/i }).click();
  await expect(page.locator('.skin .option').first()).toBeVisible(); // the start page has radios too
}
async function setNotebook(page: Page) {
  await page.goto('/#/settings');
  await page.locator('.pick-look label', { hasText: 'Notebook' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-look', 'notebook');
}
const tool = (page: Page, name: string) => page.locator('.tools').getByRole('button', { name, exact: true });
const at = async (page: Page, section: string, n: string) => {
  await expect(page.locator('.nust .subject')).toHaveText(section);
  await expect(page.locator('.nust .barline b')).toHaveText(n);
};
const noSideways = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
const headerFits = (page: Page) => page.evaluate(() => [...document.querySelectorAll('.topbar *')].every(e => e.getBoundingClientRect().right <= innerWidth));

test('NUST-like: an answer counts only after Save; moving on drops it; Review needs a saved answer', async ({ page }) => {
  await open(page, 'NUST-like');
  await at(page, 'Maths', '1 of 4');
  await expect(tool(page, 'Review')).toBeDisabled();
  await page.getByRole('radio').nth(1).click();
  await expect(page.locator('.state')).toContainText('Not saved');
  await tool(page, 'Next').click();
  await expect(page.locator('.toast')).toContainText('Question 1 wasn’t saved');
  await tool(page, 'Prev').click();
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);

  await page.getByRole('radio').nth(1).click();
  await tool(page, 'Save').click();
  await tool(page, 'Review').click();
  await expect(page.locator('.state')).toContainText('marked for review');
  await noSideways(page);

  await tool(page, 'Next Section').click();
  await at(page, 'Physics', '1 of 4'); // counted within the section
  await tool(page, 'Next').click();
  await noSideways(page); // the long formula scrolls inside its box
  // A reload comes back to the same question with the saved answer kept.
  await page.waitForTimeout(300);
  await page.reload();
  await at(page, 'Physics', '2 of 4');
  await page.locator('.nust .filter').selectOption('review');
  await tool(page, 'First').click();
  await at(page, 'Maths', '1 of 4');
  await expect(page.getByRole('radio').nth(1)).toBeChecked();
});

test('NUST-like: the number list jumps through the whole paper and follows the filter', async ({ page }) => {
  await open(page, 'NUST-like');
  await expect(page.getByRole('timer')).toHaveText(/^02 : 59 : \d\d$/);
  await page.getByLabel('Go to question').selectOption({ label: '7' });
  await at(page, 'Physics', '3 of 4');
  await page.getByRole('radio').first().click();
  await tool(page, 'Save').click();
  await page.locator('.nust .filter').selectOption('unattempted');
  await tool(page, 'Next').click();
  await at(page, 'Physics', '4 of 4');
  await expect(page.locator('.nust .goto option')).toHaveCount(7);
  await noSideways(page);
});

test('NUST-like: finishing with an unsaved pick warns, and it does not count', async ({ page }) => {
  await open(page, 'NUST-like');
  await page.getByRole('radio').nth(1).click();
  await tool(page, 'Save').click();
  await tool(page, 'Next').click();
  await page.getByRole('radio').nth(1).click();
  await page.getByRole('button', { name: /finish your test/i }).click();
  await expect(page.getByRole('dialog')).toContainText('isn’t saved');
  await page.getByRole('button', { name: /submit anyway/i }).click();
  await expect(page.locator('.big-score')).toContainText('1');
  await expect(page.locator('.big-score')).toContainText('/8');
});

test('NUST-like practice: the answer shows after Save, not before', async ({ page }) => {
  await open(page, 'NUST-like', 'Practice');
  await page.getByRole('radio').first().click();
  await expect(page.locator('.feedback')).toHaveCount(0);
  await tool(page, 'Save').click();
  await expect(page.locator('.feedback.bad')).toBeVisible();
  await page.getByRole('radio').nth(1).click();
  await expect(page.getByRole('radio').first()).toBeChecked();
});

test('a test moves between skins with every answer', async ({ page }) => {
  await open(page, 'Notebook');
  await page.locator('.question').nth(0).getByRole('radio').nth(1).click();
  await page.locator('.question').nth(2).getByRole('radio').nth(1).click();
  await page.waitForTimeout(300);
  const setSkin = async (name: string) => {
    await page.goto('/#/settings');
    await page.locator('.pick-skin label', { hasText: name }).click();
    await page.waitForTimeout(200);
    await page.goto('/mcqs/#/');
    await page.getByRole('button', { name: /continue|resume/i }).or(page.getByRole('link', { name: /continue|resume/i })).first().click();
  };
  await setSkin('NUST-like');
  await at(page, 'Maths', '2 of 4'); // the first gap
  await page.getByRole('radio').nth(1).click();
  await tool(page, 'Save').click();
  await page.waitForTimeout(300);
  await setSkin('Same as the site');
  await expect(page.locator('.option.chosen')).toHaveCount(3);
  await page.locator('.end-bar .btn').click();
  await page.getByRole('button', { name: /submit anyway/i }).click();
  await expect(page.locator('.big-score')).toContainText('3');
});

test('jump buttons find the skipped question in the middle and never cover an option', async ({ page }) => {
  await open(page, 'Notebook');
  await expect(page.locator('.timer')).toContainText('2:59:');
  expect(await headerFits(page)).toBe(true);
  const q = page.locator('.question');
  for (const i of [0, 1, 3]) await q.nth(i).getByRole('radio').first().click();
  const top = (i: number) => q.nth(i).evaluate(e => e.getBoundingClientRect().top - document.querySelector('.progress')!.getBoundingClientRect().bottom);
  const down = page.getByRole('button', { name: 'Next unanswered question' });
  const up = page.getByRole('button', { name: 'Skipped question above' });
  await page.evaluate(() => scrollTo(0, 0));
  await page.mouse.move(100, 300);
  await page.mouse.wheel(0, -10);
  await down.click();
  await expect.poll(() => top(2)).toBeLessThan(20);
  await down.click(); // the fourth is answered
  await expect.poll(async () => (await q.nth(4).evaluate(e => e.getBoundingClientRect().top)) < innerHeightOf(page)).toBe(true);
  await up.click();
  await expect.poll(() => top(2)).toBeGreaterThan(-1);
  await expect(up).toBeDisabled();
  // The buttons have their own space.
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  const covered = await page.evaluate(() => {
    const bar = document.querySelector('.jump')!.getBoundingClientRect();
    return [...document.querySelectorAll('.question:last-child .option, .end-bar .btn')].filter(o => {
      const r = o.getBoundingClientRect();
      return r.bottom > bar.top + 1 && r.top < bar.bottom - 1 && r.right > bar.left && r.left < bar.right;
    }).length;
  });
  expect(covered).toBe(0);
  await noSideways(page);
});
const innerHeightOf = (page: Page) => page.viewportSize()!.height;

test('a whole test by keyboard, in both skins', async ({ page }) => {
  await open(page, 'Notebook');
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog')).toContainText('Keyboard shortcuts');
  await page.keyboard.press('b'); // ignored while the list is open
  await page.keyboard.press('Escape');
  await expect(page.locator('.option.chosen')).toHaveCount(0);
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press(i % 2 ? '2' : 'b');
    if (i === 0) await page.keyboard.press('m');
    if (i < 7) await page.keyboard.press('n');
  }
  await expect(page.locator('.option.chosen')).toHaveCount(8);
  await expect(page.locator('.question').first()).toHaveClass(/flagged/);
  await page.locator('.topbar .btn.primary').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.big-score')).toContainText('8');

  await open(page, 'NUST-like');
  for (let i = 0; i < 8; i++) for (const k of ['b', 's', 'n']) await page.keyboard.press(k);
  await expect(page.locator('.nust .goto')).toHaveValue('7'); // the last question
  await page.getByRole('button', { name: /finish your test/i }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.big-score')).toContainText('8');
});

for (const how of ['Space', 'scrollbar'] as const) {
  test(`Notebook: after scrolling by ${how}, a key answers the question on screen, not the one left behind`, async ({ page }) => {
    await open(page, 'Notebook');
    await page.keyboard.press('a');
    await page.keyboard.press('m');
    const first = page.locator('.question').first();
    await expect(first.getByRole('radio').first()).toBeChecked();
    const gone = () => first.evaluate(e => e.getBoundingClientRect().bottom < 0);
    if (how === 'Space') {
      for (let i = 0; i < 5 && !(await gone()); i++) {
        await page.keyboard.press('Space');
        await page.waitForTimeout(500);
      }
    } else {
      await page.waitForTimeout(400); // the jump to the first question is over
      await page.evaluate(() => scrollTo(0, document.querySelectorAll('.question')[3].getBoundingClientRect().top + scrollY - 100));
      await page.waitForTimeout(400);
    }
    expect(await gone()).toBe(true);
    await page.keyboard.press('b');
    await page.keyboard.press('m');
    await expect(first.getByRole('radio').first()).toBeChecked();
    await expect(first).toHaveClass(/flagged/);
    await expect(page.locator('.option.chosen')).toHaveCount(2);
    const answered = page.locator('.question', { has: page.locator('.option.chosen') }).nth(1);
    await expect(answered).toBeInViewport();
    await expect(answered).toHaveClass(/flagged/);
  });
}

test('shortcuts are ignored while a box or list has the focus', async ({ page }) => {
  await open(page, 'NUST-like');
  await page.locator('.nust .filter').focus();
  await page.keyboard.press('b');
  await page.evaluate(() => document.querySelector('.skin')!.append(Object.assign(document.createElement('input'), { id: 'typing' })));
  await page.locator('#typing').focus();
  await page.keyboard.press('b');
  await page.keyboard.press('n');
  await expect(page.locator('#typing')).toHaveValue('bn');
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);
  await at(page, 'Maths', '1 of 4');
  await page.locator('#typing').blur();
  await page.keyboard.press('b');
  await expect(page.getByRole('radio').nth(1)).toBeChecked();
});

test('a skin this version does not know falls back to the site’s look', async ({ page }) => {
  await open(page, 'Notebook');
  await page.evaluate(() => localStorage.setItem('mashq.appearance', JSON.stringify({ theme: 'dark', size: 'm', skin: 'from-the-future' })));
  await page.reload();
  await expect(page.locator('.skin-default')).toBeVisible();
});
