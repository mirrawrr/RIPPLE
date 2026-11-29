import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const nav = (page: Page) => page.getByRole('navigation');
const historyLength = (page: Page) => page.evaluate<number>('history.length'); // string form: tests/ is type-checked without DOM lib

test.describe('URL scenario loading', () => {
  test('initial scenario values are carried by the nav links', async ({ page }) => {
    await page.goto('/?m=40&d=10&c=oil&x=1');
    await expect(h1(page)).toHaveText('Overview');
    for (const name of ['Overview', 'Explore', 'Scenario Lab', 'Intelligence Brief']) {
      const href = await nav(page).getByRole('link', { name, exact: true }).getAttribute('href');
      expect(href).toContain('m=40&d=10&c=oil');
      expect(href).toContain('x=1');
    }
  });

  test('malformed parameters are corrected with a notice, replace-only, dismissible', async ({ page }) => {
    await page.goto('/');
    const before = await historyLength(page);
    await page.goto('/?m=abc&d=0&c=gas&x=1');
    // The same text is also in the live region, so scope to the visible notice.
    const notice = page.locator('.notice-corrections');
    await expect(notice).toContainText('Corrected URL parameters:');
    await expect(page).toHaveURL(/m=25&d=7&c=both&x=1/);
    // page.goto adds one entry; the correction itself must not add another.
    expect(await historyLength(page)).toBe(before + 1);
    await page.getByRole('button', { name: 'Dismiss' }).click();
    await expect(notice).toHaveCount(0);
  });
});

test.describe('View navigation', () => {
  // Task 5.9: mode is decoded and written from state (canonical position after m, d, c), so the
  // former `mode=whatever` (carried verbatim) became a valid `mode=demo`; invalid values are covered in mode.spec.ts.
  test('clicks preserve m,d,c, unrelated params and mode; one history entry per click', async ({ page }) => {
    await page.goto('/?m=40&d=10&c=oil&mode=demo&x=1');
    await expect(h1(page)).toHaveText('Overview');
    const start = await historyLength(page);
    const query = new URL(page.url()).search;
    expect(query).toBe('?m=40&d=10&c=oil&mode=demo&x=1');
    const targets = [
      ['Explore', '/explore'],
      ['Scenario Lab', '/scenario-lab'],
      ['Intelligence Brief', '/intelligence-brief'],
    ];
    let i = 0;
    for (const [name, path] of targets) {
      await nav(page).getByRole('link', { name, exact: true }).click();
      await expect(h1(page)).toHaveText(name);
      i++;
      const url = new URL(page.url());
      expect(url.pathname).toBe(path);
      expect(url.search).toBe(query);
      expect(await historyLength(page)).toBe(start + i);
    }
  });

  test('Back and Forward restore the previous View and URL', async ({ page }) => {
    await page.goto('/?m=40&d=10&c=oil');
    await nav(page).getByRole('link', { name: 'Explore', exact: true }).click();
    await expect(h1(page)).toHaveText('Explore');
    const exploreUrl = page.url();
    await page.goBack();
    await expect(h1(page)).toHaveText('Overview');
    await expect(page).toHaveURL(/\/\?m=40&d=10&c=oil$/);
    await page.goForward();
    await expect(h1(page)).toHaveText('Explore');
    expect(page.url()).toBe(exploreUrl);
  });

  test('no history or URL loops after load and navigation', async ({ page }) => {
    await page.goto('/?m=abc&x=1');
    await page.waitForTimeout(500);
    const len1 = await historyLength(page);
    const url1 = page.url();
    await page.waitForTimeout(500);
    expect(await historyLength(page)).toBe(len1);
    expect(page.url()).toBe(url1);

    await nav(page).getByRole('link', { name: 'Explore', exact: true }).click();
    await expect(h1(page)).toHaveText('Explore');
    await page.waitForTimeout(500);
    const len2 = await historyLength(page);
    const url2 = page.url();
    await page.waitForTimeout(500);
    expect(await historyLength(page)).toBe(len2);
    expect(page.url()).toBe(url2);
    expect(len2).toBe(len1 + 1);
  });

  test('unknown path shows the Overview with a not-found notice', async ({ page }) => {
    await page.goto('/no/such/place');
    await expect(h1(page)).toHaveText('Overview');
    await expect(page.locator('.notice-not-found')).toContainText('/no/such/place');
    await expect(nav(page).getByRole('link', { name: 'Overview', exact: true })).toHaveAttribute('aria-current', 'page');
    expect(new URL(page.url()).pathname).toBe('/no/such/place');
  });

  test('live region announces the View name after a nav click', async ({ page }) => {
    await page.goto('/');
    await expect(h1(page)).toHaveText('Overview');
    await nav(page).getByRole('link', { name: 'Explore', exact: true }).click();
    await expect(page.locator('[aria-live="polite"]')).toHaveText('Explore');
  });

  for (const [label, path] of [
    ['Overview', '/'],
    ['Explore', '/explore'],
    ['Scenario Lab', '/scenario-lab'],
    ['Intelligence Brief', '/intelligence-brief'],
  ]) {
    test(`deep link and reload keep the View and query on ${path}`, async ({ page }) => {
      await page.goto(`${path}?m=40&d=10&c=oil&x=1`);
      await expect(h1(page)).toHaveText(label);
      await page.reload();
      await expect(h1(page)).toHaveText(label);
      const url = new URL(page.url());
      expect(url.pathname).toBe(path);
      expect(url.search).toBe('?m=40&d=10&c=oil&x=1');
    });
  }
});

test.describe('Footer and data requests', () => {
  test('footer shows the dataset version and build date from schema-version.json', async ({ page }) => {
    const meta = JSON.parse(readFileSync('public/data/schema-version.json', 'utf8')) as {
      schemaVersion: string;
      buildDate: string;
    };
    await page.goto('/');
    await expect(page.getByRole('contentinfo')).toContainText(
      `Dataset version ${meta.schemaVersion}, build date ${meta.buildDate}`,
    );
    expect(meta.buildDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('historical default never requests demo data', async ({ page }) => {
    const urls: string[] = [];
    page.on('request', (r) => urls.push(r.url()));
    await page.goto('/');
    await expect(page.getByRole('contentinfo')).toContainText('Dataset version');
    for (const name of ['Explore', 'Scenario Lab', 'Intelligence Brief']) {
      await nav(page).getByRole('link', { name, exact: true }).click();
      await expect(h1(page)).toHaveText(name);
    }
    expect(urls.length).toBeGreaterThan(0);
    expect(urls.filter((u) => u.includes('/data/demo/'))).toEqual([]);
  });
});
