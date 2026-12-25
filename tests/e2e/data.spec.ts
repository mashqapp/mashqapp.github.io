import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import lz from 'lz-string';

const { compressToEncodedURIComponent } = lz;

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

const block = (n: number, topic = 'Question') =>
  Array.from({ length: n }, (_, k) => `Q${k + 1}. ${topic} number ${k + 1}?\nA) first ${k + 1}\nB) second\nC) third\nD) fourth\nAnswer: A`).join('\n\n');

async function save(page: Page, text: string, title: string) {
  await page.goto('/mcqs/#/');
  await page.getByLabel('Paste questions').fill(text);
  await page.getByRole('button', { name: 'Read questions' }).click();
  await page.locator('.title-input').fill(title);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page).toHaveURL(/#\/quiz\//);
}
async function takeTest(page: Page) {
  await page.getByRole('button', { name: /^Start( a new attempt)?$/ }).click();
  await page.locator('.question').first().getByRole('radio').first().click();
  await page.locator('.end-bar .btn').click();
  const anyway = page.getByRole('button', { name: 'Submit anyway' });
  if (await anyway.isVisible()) await anyway.click();
  await expect(page).toHaveURL(/#\/result\//);
}

/** Everything in the database, sorted, for exact comparison. Automatic copies are left out. */
const dump = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Record<string, unknown[]>>((resolve, reject) => {
        const req = indexedDB.open('mashq');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const idb = req.result;
          const out: Record<string, unknown[]> = {};
          const tx = idb.transaction(['quizzes', 'attempts', 'kv'], 'readonly');
          for (const name of ['quizzes', 'attempts', 'kv']) {
            const r = tx.objectStore(name).getAll();
            r.onsuccess = () => {
              out[name] = (r.result as { id?: string; key?: string }[])
                .filter(x => !String(x.key ?? '').startsWith('backup:'))
                .sort((a, b) => String(a.id ?? a.key).localeCompare(String(b.id ?? b.key)));
            };
          }
          tx.oncomplete = () => {
            idb.close();
            resolve(out);
          };
        };
      }),
  );

async function exportAll(page: Page): Promise<string> {
  await page.goto('/#/data');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save backup file' }).click()]);
  expect(dl.suggestedFilename()).toMatch(/^mashq-backup-\d{4}-\d\d-\d\d\.json$/);
  return readFileSync((await dl.path())!, 'utf8');
}
async function importText(page: Page, text: string, name = 'backup.json') {
  await page.goto('/#/data');
  await page.getByLabel('Choose backup file').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
}
async function resetAll(page: Page) {
  await page.goto('/#/data');
  await page.getByRole('button', { name: 'Delete everything…' }).click();
  const confirm = page.getByRole('dialog').getByRole('button', { name: 'Delete everything' });
  await expect(confirm).toBeDisabled();
  await page.getByLabel('Type DELETE to confirm').fill('delete');
  await confirm.click();
  await expect(page.locator('.toast', { hasText: 'Everything was deleted' })).toBeVisible();
}

test('export → reset → import gives back exactly the same data, theme included', async ({ page }) => {
  await save(page, block(3), 'Round trip quiz');
  await takeTest(page);
  await page.goto('/#/settings');
  await page.getByText('Dark', { exact: true }).click();
  const before = await dump(page);
  expect(before.quizzes).toHaveLength(1);

  const file = await exportAll(page);
  await noSidewaysOverflow(page);
  await resetAll(page);
  expect(await dump(page)).toEqual({ quizzes: [], attempts: [], kv: [] });
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');

  await importText(page, file);
  for (const g of ['Quizzes', 'Results', 'Settings']) await expect(page.locator('.data-review')).toContainText(g);
  await noSidewaysOverflow(page);
  await page.getByRole('button', { name: 'Bring in' }).click();
  await expect(page.locator('.data-done')).toContainText('Quizzes: 1 added');
  expect(await dump(page)).toEqual(before);

  // The imported theme wins over the local mirror after a reload.
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.goto('/mcqs/#/');
  await expect(page.locator('.lib-item')).toHaveCount(1);
});

test('merging the same file twice makes no duplicates; Replace keeps a copy that can be put back', async ({ page }) => {
  await save(page, block(2, 'Alpha'), 'Alpha quiz');
  const file = await exportAll(page);
  await save(page, block(2, 'Beta'), 'Beta quiz');

  for (let i = 0; i < 2; i++) {
    await importText(page, file);
    await page.getByRole('button', { name: 'Bring in' }).click();
    await expect(page.locator('.data-done')).toBeVisible();
  }
  await page.goto('/mcqs/#/');
  await expect(page.locator('.lib-item')).toHaveCount(2);

  // Replace the quizzes: Beta goes, and an automatic copy appears.
  await importText(page, file);
  await page.locator('.data-review li', { hasText: 'Quizzes' }).getByText('Replace mine').click();
  await expect(page.locator('.data-review .notice')).toContainText('Quizzes on this device will be replaced');
  await page.getByRole('button', { name: 'Bring in' }).click();
  await expect(page.locator('.data-done')).toContainText('1 removed');
  await expect(page.locator('.data-backups li')).toHaveCount(1);
  await noSidewaysOverflow(page);
  await page.getByRole('button', { name: 'Put back' }).click();
  await page.getByRole('button', { name: 'Bring in' }).click();
  await page.goto('/mcqs/#/');
  await expect(page.locator('.lib-item')).toHaveCount(2);
});

test('a damaged file, or a file that isn’t a backup, changes nothing', async ({ page }) => {
  await save(page, block(2), 'Keep me');
  const file = JSON.parse(await exportAll(page));
  const before = await dump(page);

  file.groups.quizzes[0].questions[0].options = 'broken';
  await importText(page, JSON.stringify(file));
  await expect(page.getByRole('alert')).toContainText('This backup is damaged');
  await importText(page, '{"mashq_export":1,"groups":{"quizzes":[{"id"');
  await expect(page.getByRole('alert')).toContainText('Nothing was changed');
  expect(await dump(page)).toEqual(before);

  // Questions picked by mistake: offered as a quiz instead.
  await importText(page, JSON.stringify({ title: 'Loose', questions: [{ q: 'Q?', options: ['a', 'b'], answer: 0 }] }), 'Questions.json');
  await page.getByRole('button', { name: 'Open the questions' }).click();
  await expect(page).toHaveURL(/#\/import/);
});

test('a share link opens a preview and saves once', async ({ page, browser }) => {
  await save(page, block(5, 'Shared'), 'Shared quiz');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Share this quiz' });
  await expect(dialog).toContainText('someone determined could still find them');
  await expect(dialog.getByRole('img', { name: 'QR code for the share link' })).toBeVisible();
  await noSidewaysOverflow(page);
  const url = await dialog.getByRole('textbox').inputValue();
  expect(url).toMatch(/\/#\/s\/[A-Za-z0-9+$-]+$/);
  expect(url).not.toContain('first 1');

  // A friend with an empty browser.
  const friend = await browser.newPage();
  await friend.goto(url);
  await expect(friend.locator('h1')).toHaveText('Shared quiz');
  await expect(friend.locator('main')).toContainText('5 questions');
  await noSidewaysOverflow(friend);
  expect((await dump(friend)).quizzes ?? []).toHaveLength(0);
  await friend.getByRole('button', { name: 'Save and open' }).click();
  await expect(friend).toHaveURL(/#\/quiz\//);
  await friend.goto(url);
  await expect(friend.getByText('You already have this quiz.')).toBeVisible();
  expect((await dump(friend)).quizzes).toHaveLength(1);
  await friend.close();
});

test('a hostile share link is harmless', async ({ page }) => {
  let dialogs = 0;
  page.on('dialog', d => {
    dialogs++;
    d.dismiss();
  });
  const evil = {
    v: 1,
    t: '<img src=x onerror="window.__pwned=1">',
    q: [['<script>window.__pwned=2</script> $\\href{javascript:alert(1)}{x}$', ['<b onclick="x">a</b>', 'b'], 0]],
    __proto__x: { polluted: 1 },
  };
  await page.goto('/#/s/' + compressToEncodedURIComponent(JSON.stringify(evil)));
  await expect(page.locator('h1')).toHaveText(evil.t);
  await expect(page.locator('main img, main script, main [onerror], main [onclick]')).toHaveCount(0);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
  expect(dialogs).toBe(0);
  expect((await dump(page)).quizzes ?? []).toHaveLength(0);

  for (const bad of ['%E0%A4%A', 'garbage', compressToEncodedURIComponent('{"v":1,"t":"x","q":[["q",["a"],0]]}')]) {
    await page.goto('/#/s/' + bad);
    await expect(page.getByRole('alert')).toContainText('This link is broken');
  }
});

test('backup reminder after 10 finished tests; share nudge once after the 3rd', async ({ page }) => {
  await save(page, block(1), 'Nudges');
  const quizUrl = page.url();
  for (let i = 1; i <= 3; i++) {
    await page.goto(quizUrl);
    await takeTest(page);
    if (i < 3) await expect(page.getByText('Studying with friends?')).toHaveCount(0);
  }
  await expect(page.getByText('Studying with friends?')).toBeVisible();
  await page.reload();
  await expect(page.locator('.big-score')).toBeVisible();
  await expect(page.getByText('Studying with friends?')).toHaveCount(0);

  // Ten finished tests arrive in a backup: the reminder shows on Home and can be dismissed.
  const file = JSON.parse(await exportAll(page));
  const done = file.groups.records[0];
  file.groups.records = Array.from({ length: 10 }, (_, i) => ({ ...done, id: 'r' + i }));
  delete file.groups.settings;
  await resetAll(page);
  await importText(page, JSON.stringify(file));
  await page.getByRole('button', { name: 'Bring in' }).click();
  await page.goto('/mcqs/#/');
  await expect(page.getByText('Time for a backup')).toBeVisible();
  await noSidewaysOverflow(page);
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect.poll(async () => JSON.stringify((await dump(page)).kv)).toContain('"backupAt":10');
  await page.reload();
  await expect(page.locator('.lib-item')).toHaveCount(1);
  await expect(page.getByText('Time for a backup')).toHaveCount(0);
});

test('a quiz from a cut-off AI reply survives backup and reset, and is shared as a file', async ({ page }) => {
  await save(page, block(3, 'Cut') + '\n\nQ4. Cut number 4?\nA) only', 'Cut-off quiz');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Share this quiz' });
  await expect(dialog).toContainText('can’t go in a link');
  await expect(dialog.getByRole('textbox')).toHaveCount(0);
  await noSidewaysOverflow(page);

  const before = (await dump(page)).quizzes;
  expect(before).toHaveLength(1);
  const file = await exportAll(page);
  await resetAll(page);
  await importText(page, file);
  await page.getByRole('button', { name: 'Bring in' }).click();
  await expect(page.locator('.data-done')).toBeVisible();
  expect((await dump(page)).quizzes).toEqual(before);
});
