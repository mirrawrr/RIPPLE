import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations } from './helpers/axe';

// Literals mirror src/config/constants.ts on purpose: the spec must not import production code.
const TOGGLE_TO_DEMO = 'Switch to Illustrative demo mode';
const TOGGLE_TO_HISTORICAL = 'Return to Historical mode';
const ANNOUNCE_DEMO = 'Illustrative demo mode on. Figures are synthetic and not historical.';
const ANNOUNCE_HISTORICAL = 'Historical mode on.';
const BANNER_TEXT =
  'ILLUSTRATIVE DEMO MODE - synthetic data and fictional assumptions. Not historical, not current, not a prediction.';
const DEMO_REFERENCE =
  'Demo figures have no reference period. They describe no real conditions, flows, or economies.';
const TITLE_PREFIX = '[Illustrative demo] ';
const DEMO_FILE_URL_PART = '/data/demo/demo-dataset.json';

const VIEWS = [
  { label: 'Overview', path: '/' },
  { label: 'Explore', path: '/explore' },
  { label: 'Scenario Lab', path: '/scenario-lab' },
  { label: 'Intelligence Brief', path: '/intelligence-brief' },
];

const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const nav = (page: Page) => page.getByRole('navigation');
const toggle = (page: Page) => page.locator('header > button');
const banner = (page: Page) => page.getByRole('region', { name: 'Demo mode banner' });
const liveRegion = (page: Page) => page.locator('[aria-live="polite"]');
const historyLength = (page: Page) => page.evaluate<number>('history.length'); // string form: tests/ has no DOM lib

test.describe('toggle into and out of demo mode', () => {
  test('click: replace-only URL write, banner, reference statement, title prefix, announcement', async ({ page }) => {
    const demoRequests: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/data/demo/')) demoRequests.push(r.url());
    });
    await page.goto('/?m=40&d=10&c=oil');
    await expect(h1(page)).toHaveText('Overview');
    await expect(toggle(page)).toHaveText(TOGGLE_TO_DEMO);
    await expect(banner(page)).toHaveCount(0);
    await expect(page).toHaveTitle('RIPPLE');
    expect(demoRequests).toEqual([]);
    const before = await historyLength(page);

    await toggle(page).click();

    await expect(page).toHaveURL(/\?m=40&d=10&c=oil&mode=demo$/);
    expect(await historyLength(page)).toBe(before); // replace: no new entry
    await expect(banner(page)).toContainText(BANNER_TEXT);
    await expect(page.getByRole('banner')).toContainText(DEMO_REFERENCE);
    await expect(page).toHaveTitle(new RegExp(`^\\[Illustrative demo\\] `));
    expect(await page.title()).toBe(`${TITLE_PREFIX}RIPPLE`);
    await expect(liveRegion(page)).toHaveText(ANNOUNCE_DEMO);
    await expect(toggle(page)).toHaveText(TOGGLE_TO_HISTORICAL);
    await expect(h1(page)).toHaveText('Overview'); // View unchanged
    await expect.poll(() => demoRequests.length).toBe(1); // the demo file is requested only after entering demo
  });

  test('keyboard: Tab to the toggle, Enter enters demo, Space returns', async ({ page }) => {
    await page.goto('/');
    await expect(h1(page)).toHaveText('Overview');
    const activeText = () => page.evaluate<string>("document.activeElement ? document.activeElement.textContent || '' : ''");
    for (let i = 0; i < 6 && (await activeText()) !== TOGGLE_TO_DEMO; i++) {
      await page.keyboard.press('Tab');
    }
    await expect(toggle(page)).toBeFocused();
    await expect(toggle(page)).toHaveAccessibleName(TOGGLE_TO_DEMO);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/mode=demo/);
    await expect(banner(page)).toBeVisible();
    await expect(toggle(page)).toBeFocused(); // same button, label changed
    await expect(toggle(page)).toHaveAccessibleName(TOGGLE_TO_HISTORICAL);
    await page.keyboard.press('Space');
    await expect(page).not.toHaveURL(/mode=/);
    await expect(banner(page)).toHaveCount(0);
    await expect(liveRegion(page)).toHaveText(ANNOUNCE_HISTORICAL);
  });

  test('banner return control: Historical mode, mode removed from URL, title restored, focus on the toggle', async ({ page }) => {
    await page.goto('/scenario-lab?m=40&mode=demo');
    await expect(banner(page)).toBeVisible();
    const before = await historyLength(page);
    await banner(page).getByRole('button', { name: TOGGLE_TO_HISTORICAL, exact: true }).click();
    await expect(banner(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/scenario-lab\?m=40&d=7&c=both$/);
    await expect(page).toHaveTitle('RIPPLE');
    await expect(toggle(page)).toBeFocused();
    await expect(toggle(page)).toHaveText(TOGGLE_TO_DEMO);
    await expect(liveRegion(page)).toHaveText(ANNOUNCE_HISTORICAL);
    expect(await historyLength(page)).toBe(before);
    await expect(page.getByRole('banner')).not.toContainText(DEMO_REFERENCE);
  });

  test('the banner is non-dismissible: its only control is the return button', async ({ page }) => {
    await page.goto('/?mode=demo');
    await expect(banner(page).getByRole('button')).toHaveCount(1);
    await expect(banner(page).locator('[aria-label*="ismiss"], [aria-label*="lose"]')).toHaveCount(0);
  });

  test('the banner stays visible while the View scrolls and uses a dashed 2px border', async ({ page }) => {
    await page.goto('/?mode=demo');
    await expect(banner(page)).toBeVisible();
    await page.addStyleTag({ content: 'main { min-height: 4000px; }' });
    await page.evaluate('window.scrollTo(0, 2000)');
    await expect.poll(() => page.evaluate<number>('window.scrollY')).toBeGreaterThan(1000);
    const top = await page.evaluate<number>("document.querySelector('.mode-banner').getBoundingClientRect().top");
    expect(top).toBeGreaterThanOrEqual(0);
    await expect(banner(page)).toBeInViewport();
    const border = await page.evaluate<string>(
      "(function () { var s = getComputedStyle(document.querySelector('.mode-banner')); return s.borderTopStyle + ' ' + s.borderTopWidth; })()",
    );
    expect(border).toBe('dashed 2px');
  });
});

test.describe('banner on all four Views, only in demo mode', () => {
  for (const view of VIEWS) {
    test(`${view.label}: deep link shows the banner, the demo reference statement and the prefixed title`, async ({ page }) => {
      await page.goto(`${view.path}?mode=demo`);
      await expect(h1(page)).toHaveText(view.label);
      await expect(banner(page)).toContainText(BANNER_TEXT);
      await expect(page.locator('header')).toContainText(DEMO_REFERENCE);
      await expect(page.locator('header')).toHaveCount(1);
      expect(await page.title()).toBe(`${TITLE_PREFIX}RIPPLE`);
      await page.goto(view.path);
      await expect(h1(page)).toHaveText(view.label);
      await expect(banner(page)).toHaveCount(0);
      await expect(page.getByText(BANNER_TEXT)).toHaveCount(0);
      await expect(page.getByText(DEMO_REFERENCE)).toHaveCount(0);
      expect(await page.title()).toBe('RIPPLE');
    });
  }

  test('navigating between Views in demo mode keeps the banner and mode in every link', async ({ page }) => {
    await page.goto('/?m=40&mode=demo');
    for (const { label } of VIEWS.slice(1)) {
      const href = await nav(page).getByRole('link', { name: label, exact: true }).getAttribute('href');
      expect(href).toMatch(/[?&]mode=demo(&|$)/);
      await nav(page).getByRole('link', { name: label, exact: true }).click();
      await expect(h1(page)).toHaveText(label);
      await expect(banner(page)).toBeVisible();
      expect(new URL(page.url()).searchParams.get('mode')).toBe('demo');
    }
  });
});

test.describe('deep links, history and URL contract', () => {
  test('/scenario-lab?m=40&mode=demo loads in demo mode and keeps m=40', async ({ page }) => {
    await page.goto('/scenario-lab?m=40&mode=demo');
    await expect(h1(page)).toHaveText('Scenario Lab');
    await expect(banner(page)).toBeVisible();
    await expect(page).toHaveURL(/\/scenario-lab\?m=40&d=7&c=both&mode=demo$/);
    await page.reload();
    await expect(banner(page)).toBeVisible();
    expect(new URL(page.url()).searchParams.get('m')).toBe('40');
  });

  test('Back and Forward across View navigations restore mode and scenario', async ({ page }) => {
    await page.goto('/?m=40&mode=demo');
    await nav(page).getByRole('link', { name: 'Explore', exact: true }).click();
    await expect(h1(page)).toHaveText('Explore');
    await nav(page).getByRole('link', { name: 'Scenario Lab', exact: true }).click();
    await expect(h1(page)).toHaveText('Scenario Lab');
    await page.goBack();
    await expect(h1(page)).toHaveText('Explore');
    await expect(banner(page)).toBeVisible();
    expect(new URL(page.url()).search).toBe('?m=40&d=7&c=both&mode=demo');
    await page.goBack();
    await expect(h1(page)).toHaveText('Overview');
    await expect(banner(page)).toBeVisible();
    await page.goForward();
    await page.goForward();
    await expect(h1(page)).toHaveText('Scenario Lab');
    await expect(banner(page)).toBeVisible();
    expect(new URL(page.url()).search).toBe('?m=40&d=7&c=both&mode=demo');
  });

  test('a mode change rewrites only its own entry: going back restores the earlier entry\'s mode', async ({ page }) => {
    await page.goto('/?m=40');
    await nav(page).getByRole('link', { name: 'Explore', exact: true }).click();
    await expect(h1(page)).toHaveText('Explore');
    const before = await historyLength(page);
    await toggle(page).click();
    await expect(banner(page)).toBeVisible();
    expect(await historyLength(page)).toBe(before);
    await page.goBack();
    await expect(h1(page)).toHaveText('Overview');
    await expect(banner(page)).toHaveCount(0);
    expect(new URL(page.url()).searchParams.has('mode')).toBe(false);
    await expect(page).toHaveTitle('RIPPLE');
    await page.goForward();
    await expect(h1(page)).toHaveText('Explore');
    await expect(banner(page)).toBeVisible();
    await expect(page).toHaveTitle(`${TITLE_PREFIX}RIPPLE`);
  });

  for (const bad of ['Demo', 'DEMO', 'bogus', 'demo&mode=demo', 'historical&mode=historical']) {
    test(`invalid mode "${bad}" becomes historical with one notice; valid parameters are kept`, async ({ page }) => {
      await page.goto(`/explore?m=40&d=14&c=lng&x=1&mode=${bad}`);
      await expect(h1(page)).toHaveText('Explore');
      const notice = page.locator('.notice-corrections');
      await expect(notice).toHaveCount(1);
      await expect(notice).toContainText('Corrected URL parameters: mode reset to historical');
      await expect(liveRegion(page)).toHaveText('Corrected URL parameters: mode reset to historical');
      await expect(page).toHaveURL(/\/explore\?m=40&d=14&c=lng&x=1$/);
      await expect(banner(page)).toHaveCount(0);
      await expect(toggle(page)).toHaveText(TOGGLE_TO_DEMO);
      for (const { label } of VIEWS) {
        const href = await nav(page).getByRole('link', { name: label, exact: true }).getAttribute('href');
        expect(href).not.toContain('mode');
        expect(href).toContain('m=40&d=14&c=lng');
      }
    });
  }

  test('a Historical session makes zero requests to /data/demo/', async ({ page }) => {
    const urls: string[] = [];
    page.on('request', (r) => urls.push(r.url()));
    await page.goto('/');
    for (const { label } of VIEWS.slice(1)) {
      await nav(page).getByRole('link', { name: label, exact: true }).click();
      await expect(h1(page)).toHaveText(label);
    }
    await page.goto('/?mode=Demo');
    await expect(h1(page)).toHaveText('Overview');
    expect(urls.length).toBeGreaterThan(0);
    expect(urls.filter((u) => u.includes('/data/demo/'))).toEqual([]);
  });
});

test.describe('storage (Req 22.13)', () => {
  test('localStorage, sessionStorage and cookies are never read or written', async ({ page }) => {
    await page.addInitScript(`
      (function () {
        var log = [];
        window.__storageAccess = log;
        ['getItem', 'setItem', 'removeItem', 'clear', 'key'].forEach(function (m) {
          var orig = Storage.prototype[m];
          Storage.prototype[m] = function (key) {
            // react-router's router.initialize() unconditionally reads this one key once per page load
            // (restoreAppliedTransitions, try/catch, never written because RIPPLE uses no view transitions).
            // It is a library read of a router-owned key that cannot be switched off; every other access
            // (any other key, any write, cookies) is still recorded and fails the test.
            if (m === 'getItem' && key === 'remix-router-transitions') return orig.apply(this, arguments);
            log.push('Storage.' + m + '(' + String(key) + ') ' + String(new Error().stack));
            return orig.apply(this, arguments);
          };
        });
        var d = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
        Object.defineProperty(Document.prototype, 'cookie', {
          configurable: true,
          get: function () { log.push('cookie.get'); return d.get.call(this); },
          set: function (v) { log.push('cookie.set'); d.set.call(this, v); },
        });
      })();
    `);
    await page.goto('/?m=40&mode=demo&x=1');
    await expect(banner(page)).toBeVisible();
    await toggle(page).click(); // back to historical
    await expect(banner(page)).toHaveCount(0);
    await toggle(page).click(); // demo again
    await nav(page).getByRole('link', { name: 'Explore', exact: true }).click();
    await expect(h1(page)).toHaveText('Explore');
    await banner(page).getByRole('button').click();
    expect(await page.evaluate<string[]>('window.__storageAccess')).toEqual([]);
    await page.goto('/?mode=Demo');
    await expect(page.locator('.notice-corrections')).toBeVisible();
    expect(await page.evaluate<string[]>('window.__storageAccess')).toEqual([]);
    expect(await page.evaluate<number>('localStorage.length + sessionStorage.length')).toBe(0);
    expect(await page.evaluate<string>('document.cookie')).toBe('');
  });
});

test.describe('demo data failure (Req 22.12)', () => {
  for (const mode of ['fulfill500', 'abort'] as const) {
    test(`${mode}: stays in demo mode, shows "Demo data unavailable" and names the file`, async ({ page }) => {
      await page.route(`**${DEMO_FILE_URL_PART}`, (route) =>
        mode === 'abort' ? route.abort() : route.fulfill({ status: 500, body: 'boom', contentType: 'text/plain' }),
      );
      await page.goto('/scenario-lab?m=40&mode=demo');
      await expect(h1(page)).toHaveText('Scenario Lab');
      const error = page.locator('main .notice-demo-error');
      await expect(error).toContainText('Demo data unavailable');
      await expect(error).toContainText('demo/demo-dataset.json');
      await expect(banner(page)).toBeVisible();
      await expect(toggle(page)).toHaveText(TOGGLE_TO_HISTORICAL);
      expect(new URL(page.url()).searchParams.get('mode')).toBe('demo');
      // Returning to Historical removes the error and shows no demo text.
      await toggle(page).click();
      await expect(error).toHaveCount(0);
      await expect(page.getByText('Demo data unavailable')).toHaveCount(0);
    });
  }
});

test.describe('axe: zero WCAG 2.2 A/AA violations in both modes', () => {
  for (const view of VIEWS) {
    test(`${view.label} in Historical mode`, async ({ page }) => {
      await page.goto(view.path);
      await expect(h1(page)).toHaveText(view.label);
      await expectNoAxeViolations(page);
    });
    test(`${view.label} in demo mode`, async ({ page }) => {
      await page.goto(`${view.path}?mode=demo`);
      await expect(h1(page)).toHaveText(view.label);
      await expect(banner(page)).toBeVisible();
      await expectNoAxeViolations(page);
    });
  }

  test('demo mode with the data-unavailable error and with the correction notice', async ({ page }) => {
    await page.route(`**${DEMO_FILE_URL_PART}`, (route) => route.fulfill({ status: 500, body: 'boom', contentType: 'text/plain' }));
    await page.goto('/?mode=demo');
    await expect(page.locator('main .notice-demo-error')).toBeVisible();
    await expectNoAxeViolations(page);
    await page.goto('/?mode=Demo');
    await expect(page.locator('.notice-corrections')).toBeVisible();
    await expectNoAxeViolations(page);
  });
});
