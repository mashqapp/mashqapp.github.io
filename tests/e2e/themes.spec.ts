import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const QUIZ = JSON.stringify({
  title: 'Theme test',
  questions: [0, 1, 2, 3].map(i => ({ n: i + 1, q: `Question ${i + 1}: what is $x^2$?`, options: ['First', 'Second', 'Third', 'Fourth'], answer: 1 })),
});
const LOOKS = { mashq: 'Mashq green', notebook: 'Notebook', minimal: 'Minimal' } as const;
type Look = keyof typeof LOOKS;
// As the built styles write them.
const PAPER = { mashq: ['#f6faf8', '#0c1612'], notebook: ['#fcfaf5', '#171a26'], minimal: ['#fff', '#121212'] } as const;

const html = (page: Page) => page.locator('html');
const token = (page: Page, name: string) => page.evaluate(n => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);
const bar = (page: Page) => page.evaluate(() => document.querySelector('meta[name="theme-color"]')!.getAttribute('content'));
async function pick(page: Page, look: Look) {
  await page.goto('/#/settings');
  await page.locator('.pick-look label', { hasText: LOOKS[look] }).click();
  await expect(html(page)).toHaveAttribute('data-look', look);
}
const save = (page: Page, a: object) => page.evaluate(v => localStorage.setItem('mashq.appearance', JSON.stringify(v)), a);
async function start(page: Page, skin: string) {
  await page.goto('/mcqs/');
  await page.getByLabel(/paste questions/i).fill(QUIZ);
  await page.getByRole('button', { name: /read questions/i }).click();
  await page.getByRole('button', { name: /^continue$/i }).click();
  await page.locator('.pick-skin label', { hasText: skin }).click();
  await page.getByRole('button', { name: /^start$/i }).click();
  await expect(page.locator('.skin .option').first()).toBeVisible();
}

test('Mashq green is the default, and a chosen theme is there again after a reload', async ({ page }) => {
  await page.goto('/#/settings');
  await expect(html(page)).toHaveAttribute('data-look', 'mashq');
  await expect(page.locator('.pick-look label.on')).toContainText('Mashq green');
  await expect(page.locator('.pick-skin label.on')).toContainText('Same as the site');
  for (const look of ['notebook', 'minimal'] as const) {
    await pick(page, look);
    expect(await token(page, '--paper')).toBe(PAPER[look][0]);
    expect(await bar(page)).toBe(PAPER[look][0]);
    expect(await token(page, '--logo')).toBe('#0f3d2f'); // the logo stays green
    await page.locator('.seg label', { hasText: /^Dark$/ }).click();
    expect(await token(page, '--paper')).toBe(PAPER[look][1]);
    await expect.poll(() => bar(page)).toBe(PAPER[look][1]);
    await page.reload();
    await expect(page.locator('.pick-look label.on')).toContainText(LOOKS[look]);
    expect(await token(page, '--paper')).toBe(PAPER[look][1]);
    expect(await bar(page)).toBe(PAPER[look][1]);
    await page.locator('.seg label', { hasText: /^Light$/ }).click();
  }
});

test('the device can choose light or dark in every theme', async ({ page }) => {
  await page.goto('/#/settings');
  for (const look of ['mashq', 'notebook', 'minimal'] as const) {
    await pick(page, look);
    for (const [i, colorScheme] of (['light', 'dark'] as const).entries()) {
      await page.emulateMedia({ colorScheme });
      expect(await token(page, '--paper')).toBe(PAPER[look][i]);
    }
  }
});

test('the first paint is already in the chosen theme', async ({ page }) => {
  await page.goto('/mcqs/');
  await save(page, { theme: 'dark', size: 'm', look: 'notebook', skin: 'default' });
  // Without the app's own code, only the page and its styles are left.
  await page.route(/\.js$/, r => r.abort());
  await page.reload();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe('rgb(23, 26, 38)');
});

test('a theme this version does not know shows as Mashq green, and is kept', async ({ page }) => {
  await page.goto('/mcqs/');
  await save(page, { theme: 'light', size: 'm', look: 'from-the-future', skin: 'default' });
  await page.goto('/#/settings');
  await page.reload();
  await expect(page.locator('.pick-look label.on')).toContainText('Mashq green');
  expect(await token(page, '--paper')).toBe(PAPER.mashq[0]);
  await page.locator('.seg label', { hasText: /^Large$/ }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('mashq.appearance')!).look)).toBe('from-the-future');
});

test('a theme survives export, reset and import; a backup from before themes still imports', async ({ page }) => {
  await start(page, 'Same as the site');
  await pick(page, 'minimal');
  await page.waitForTimeout(200);
  await page.goto('/#/data');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save backup file' }).click();
  const text = readFileSync(await (await download).path(), 'utf8');
  const file = JSON.parse(text);
  const row = file.groups.settings.find((r: { key: string }) => r.key === 'appearance');
  expect(row.value.look).toBe('minimal');

  const restore = async (body: string) => {
    await page.goto('/#/data');
    await page.getByRole('button', { name: 'Delete everything…' }).click();
    const confirm = page.getByRole('dialog').getByRole('button', { name: 'Delete everything' });
    await page.getByRole('dialog').getByRole('textbox').fill('DELETE');
    await confirm.click();
    await expect(html(page)).toHaveAttribute('data-look', 'mashq');
    await page.getByLabel('Choose backup file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(body) });
    await page.getByRole('button', { name: 'Bring in' }).click();
    await expect(page.locator('.data-done')).toBeVisible();
  };
  await restore(text);
  await expect(html(page)).toHaveAttribute('data-look', 'minimal');
  await page.reload();
  await expect(html(page)).toHaveAttribute('data-look', 'minimal');

  row.value = { theme: 'dark', size: 'm', skin: 'nust' };
  await restore(JSON.stringify(file));
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  await expect(html(page)).toHaveAttribute('data-look', 'mashq');
});

test('the theme can change halfway through a test without losing an answer', async ({ page }) => {
  await start(page, 'Same as the site');
  const url = page.url();
  for (const [i, look] of (['notebook', 'minimal', 'mashq'] as const).entries()) {
    await page.locator('.question').nth(i).getByRole('radio').nth(1).click();
    await page.waitForTimeout(300);
    await pick(page, look);
    await page.goto(url);
    await expect(page.locator('.option.chosen')).toHaveCount(i + 1);
  }
  await page.locator('.end-bar .btn').click();
  await page.getByRole('button', { name: /submit anyway/i }).click();
  await expect(page.locator('.big-score')).toContainText('3');
});

test('NUST-like looks exactly the same in every theme, light and dark', async ({ page }) => {
  await start(page, 'NUST-like');
  await page.locator('.nust .option').first().click();
  const look = () =>
    page.evaluate(() => {
      const props = ['color', 'background-color', 'background-image', 'border-top-color', 'border-top-width', 'border-radius', 'font-family', 'font-size', 'font-weight', 'width', 'height', 'padding-top', 'padding-left', 'margin-top'];
      return [...document.querySelectorAll<HTMLElement>('.skin, .skin *')].map(e => {
        const c = getComputedStyle(e);
        return e.className + ' ' + props.map(p => (e.matches('[role=timer]') && p === 'width' ? '' : c.getPropertyValue(p))).join('|');
      });
    });
  await page.addStyleTag({ content: '* { transition: none !important; }' });
  const first = await look();
  expect(first.length).toBeGreaterThan(40);
  for (const id of Object.keys(LOOKS))
    for (const theme of ['light', 'dark']) {
      await page.evaluate(([l, t]) => Object.assign(document.documentElement.dataset, { look: l, theme: t }), [id, theme]);
      expect(await look(), `${id}, ${theme}`).toEqual(first);
    }
});

test('no page is wider than the screen in any theme', async ({ page }) => {
  await start(page, 'Same as the site');
  await page.locator('.question').first().getByRole('radio').nth(1).click();
  await page.locator('.end-bar .btn').click();
  await page.getByRole('button', { name: /submit anyway/i }).click();
  await expect(page.locator('.big-score')).toBeVisible();
  const result = page.url();
  for (const look of ['mashq', 'notebook', 'minimal'] as const) {
    await pick(page, look);
    for (const url of ['/', '/mcqs/#/', '/#/settings', '/#/data', '/#/ask', '/#/library', '/#/progress', '/#/mistakes', '/#/aggregate/mdcat', result]) {
      await page.goto(url);
      await expect(page.locator('main')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${look} ${url}`).toBeLessThanOrEqual(0);
    }
  }
});
