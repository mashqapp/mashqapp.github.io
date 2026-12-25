import { expect, test } from '@playwright/test';

const PAGES = ['help', 'about', 'privacy', 'terms', 'licences', ...['nust-net', 'ecat', 'mdcat', 'fast', 'giki', 'pieas'].map(x => `calculators/${x}`)];

test('every public page has its own address, words for search engines, and fits the screen without a script', async ({ page, browser, request }) => {
  const plain = await browser.newPage({ javaScriptEnabled: false, viewport: test.info().project.use.viewport });
  const base = test.info().project.use.baseURL!;
  const map = await (await request.get('/sitemap.xml')).text();
  expect(await (await request.get('/robots.txt')).text()).toContain('sitemap.xml');
  const seen = new Set<string>();
  for (const id of PAGES) {
    await plain.goto(`${base}/${id}/`);
    await expect(plain.locator('h1')).toHaveCount(1);
    seen.add(await plain.title());
    seen.add((await plain.locator('meta[name="description"]').getAttribute('content'))!);
    const url = `https://mashqapp.github.io/${id}/`;
    await expect(plain.locator('link[rel="canonical"]')).toHaveAttribute('href', url);
    await expect(plain.locator('meta[property="og:url"]')).toHaveAttribute('content', url);
    expect(map).toContain(`<loc>${url}</loc>`);
    expect(await plain.content()).not.toMatch(/\{\{|<!-- page|\*\*|\]\(/);
    expect(await plain.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), id).toBeLessThanOrEqual(0);
  }
  expect(seen.size).toBe(PAGES.length * 2);
  // Every link to our own site leads somewhere.
  await plain.goto(`${base}/`);
  const links = await plain.locator('.foot a').evaluateAll(a => a.map(x => x.getAttribute('href')!));
  expect(links).toHaveLength(10);
  for (const href of links) expect(PAGES).toContain(href.slice(1, -1));
  await plain.close();
  await page.goto('/help/');
  await page.getByRole('link', { name: 'Open Mashq' }).click();
  await expect(page.getByLabel(/paste questions/i)).toBeVisible();
});

test('a calculator page works, and shares its marks with the app', async ({ page }) => {
  await page.goto('/calculators/mdcat/');
  const fill = async (part: string, got: string, of: string) => {
    const box = page.locator('.mark', { hasText: part });
    await box.getByLabel('Marks').fill(got);
    await box.getByLabel('Out of').fill(of);
  };
  await fill('MDCAT', '126', '180');
  await fill('FSc', '935', '1100');
  await fill('Matric', '990', '1100');
  await expect(page.locator('.big-score')).toContainText('78.00'); // the worked example on the same page
  await expect(page.locator('main')).toContainText('78.00%.');
  await page.waitForTimeout(200);
  await page.goto('/mcqs/#/aggregate/mdcat');
  await expect(page.locator('.big-score')).toContainText('78.00');
});
