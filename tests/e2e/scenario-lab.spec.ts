import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations } from './helpers/axe';

/** Task 9.4: Scenario Lab against the production preview. Literals mirror src/config/constants.ts on purpose. */
const MAG_LABEL = 'Hypothetical percentage reduction in baseline transit flow';

const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const liveRegion = (page: Page) => page.locator('[aria-live="polite"]');
const panels = (page: Page) => page.locator('main .commodity-panel');

test('Historical /scenario-lab renders the heading, controls and one panel per commodity', async ({ page }) => {
  await page.goto('/scenario-lab');
  await expect(h1(page)).toHaveText('Scenario Lab');
  await expect(page.getByLabel(MAG_LABEL)).toBeVisible();
  await expect(panels(page)).toHaveCount(2);
  await expect(page.locator('main h2')).toHaveCount(3); // controls + oil + LNG
});

test('Historical mode shows no synthetic values and says "Source unavailable"', async ({ page }) => {
  await page.goto('/scenario-lab');
  await expect(panels(page)).toHaveCount(2);
  const main = page.locator('main');
  await expect(main).toContainText('Source unavailable');
  await expect(main).toContainText('Not calculable: missing baselineTransitFlow');
  await expect(main).not.toContainText('demo oil units');
  await expect(main).not.toContainText('Demo Economy');
  await expect(main).not.toContainText('Illustrative demo');
});

test('demo mode shows calculated demo results with the Illustrative demo marker', async ({ page }) => {
  await page.goto('/scenario-lab?mode=demo');
  await expect(panels(page)).toHaveCount(2);
  const oil = page.locator('main .commodity-panel[data-commodity="oil"]');
  await expect(oil).toContainText('250 demo oil units per day');
  await expect(oil.locator('.demo-marker').first()).toHaveText('Illustrative demo');
  await expect(page.locator('main')).toContainText('Demo Economy A (fictional)');
  await expect(page.locator('main')).toContainText('No Source_Record - synthetic illustrative value');
});

test('changing the magnitude to 50 updates the results and announces with the demo prefix', async ({ page }) => {
  await page.goto('/scenario-lab?mode=demo');
  const oil = page.locator('main .commodity-panel[data-commodity="oil"]');
  await expect(oil).toContainText('250 demo oil units per day');
  await expect(liveRegion(page)).not.toHaveText(/^Illustrative demo\.\s/); // nothing announced on load
  await page.getByLabel(MAG_LABEL).fill('50');
  await expect(oil).toContainText('500 demo oil units per day');
  await expect(liveRegion(page)).toHaveText(/^Illustrative demo\. /);
  expect((await liveRegion(page).innerText()).length).toBeLessThanOrEqual(150);
});

test('axe finds no WCAG 2.2 A/AA violations on Scenario Lab in either mode', async ({ page }) => {
  await page.goto('/scenario-lab');
  await expect(panels(page)).toHaveCount(2);
  await expectNoAxeViolations(page);
  await page.goto('/scenario-lab?mode=demo');
  await expect(page.locator('main .commodity-panel[data-commodity="oil"]')).toContainText('demo oil units per day');
  await expectNoAxeViolations(page);
});

/* ---------- Task 9.5 ---------- */

const DUR_LABEL = 'Hypothetical duration (days)';
const DEMO_UNAVAILABLE = 'Demo data unavailable';
const panel = (page: Page, id: 'oil' | 'lng') => page.locator(`main .commodity-panel[data-commodity="${id}"]`);
const exposureRow = (page: Page, id: 'oil' | 'lng', economy: string) =>
  panel(page, id).locator('.chart-exposure tbody tr').filter({ hasText: `Demo Economy ${economy} (fictional)` });

/** Presses Tab until the target has focus (at most 60 presses), so the field is reached by keyboard. */
async function tabTo(page: Page, target: ReturnType<Page['locator']>) {
  for (let i = 0; i < 60; i++) {
    if (await target.evaluate((el) => el.matches(':focus'))) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

async function typeInto(page: Page, label: string, value: string) {
  await tabTo(page, page.getByLabel(label));
  await page.keyboard.press('Control+A');
  await page.keyboard.type(value);
  await page.keyboard.press('Tab');
}

test.describe('Task 9.5 demo defaults', () => {
  test('all required values are visible in the correct panel', async ({ page }) => {
    await page.goto('/scenario-lab?mode=demo');
    await expect(panels(page)).toHaveCount(2);
    const oil = panel(page, 'oil');
    const lng = panel(page, 'lng');
    await expect(oil).toContainText('Hypothetical daily flow reduction: 250 demo oil units per day');
    await expect(oil).toContainText('Hypothetical cumulative flow reduction: 1,750 demo oil units');
    await expect(lng).toContainText('Baseline transit flow: 73,000 demo LNG units per year');
    await expect(lng).toContainText('Baseline daily flow: 200 demo LNG units per day');
    await expect(lng).toContainText('Hypothetical daily flow reduction: 50 demo LNG units per day');
    await expect(lng).toContainText('Hypothetical cumulative flow reduction: 350 demo LNG units');
    await expect(lng).toContainText('Period day count: 365 days');
    await expect(oil).not.toContainText('demo LNG units');
    await expect(lng).not.toContainText('demo oil units');
  });

  test('exposure values for Demo Economy A to D in both the chart and the table', async ({ page }) => {
    await page.goto('/scenario-lab?mode=demo');
    await expect(exposureRow(page, 'oil', 'A')).toContainText('20 percent');
    await expect(exposureRow(page, 'oil', 'B')).toContainText('12.5 percent');
    await expect(exposureRow(page, 'oil', 'C')).toContainText('5 percent');
    await expect(exposureRow(page, 'lng', 'A')).toContainText('15 percent');
    await expect(exposureRow(page, 'lng', 'D')).toContainText('7.5 percent');
    await expect(panel(page, 'oil').locator('svg [data-exposure-index]')).toHaveText(['20 percent', '12.5 percent', '5 percent']);
    await expect(panel(page, 'lng').locator('svg [data-exposure-index]')).toHaveText(['15 percent', '7.5 percent']);
    await expect(page.locator('main .exposure-disclaimer')).toHaveCount(2);
  });

  test('headings "Crude oil" and "LNG" are visible in both modes', async ({ page }) => {
    for (const url of ['/scenario-lab', '/scenario-lab?mode=demo']) {
      await page.goto(url);
      await expect(page.getByRole('heading', { level: 2, name: 'Crude oil', exact: true })).toBeVisible();
      await expect(page.getByRole('heading', { level: 2, name: 'LNG', exact: true })).toBeVisible();
    }
  });

  test('the Illustrative demo marker is beside the three control labels in demo mode only', async ({ page }) => {
    await page.goto('/scenario-lab?mode=demo');
    const controls = page.locator('main .scenario-controls');
    await expect(controls.locator('.class-label[data-class="Hypothetical"]')).toHaveCount(3);
    await expect(controls.locator('.demo-marker')).toHaveText(['Illustrative demo', 'Illustrative demo', 'Illustrative demo']);
    await page.goto('/scenario-lab');
    await expect(page.locator('main .scenario-controls .class-label[data-class="Hypothetical"]')).toHaveCount(3);
    await expect(page.locator('main .scenario-controls .demo-marker')).toHaveCount(0);
  });
});

test.describe('Task 9.5 keyboard interactions in demo mode', () => {
  test('magnitude and duration typed by keyboard update values and announce with the demo prefix', async ({ page }) => {
    await page.goto('/scenario-lab?mode=demo');
    await expect(panels(page)).toHaveCount(2);
    await typeInto(page, MAG_LABEL, '50');
    await expect(panel(page, 'oil')).toContainText('Hypothetical daily flow reduction: 500 demo oil units per day');
    await expect(panel(page, 'lng')).toContainText('Hypothetical daily flow reduction: 100 demo LNG units per day');
    await expect(exposureRow(page, 'oil', 'A')).toContainText('40 percent');
    await expect(liveRegion(page)).toHaveText(/^Illustrative demo\. /);
    expect((await liveRegion(page).innerText()).length).toBeLessThanOrEqual(150);

    await typeInto(page, DUR_LABEL, '10');
    await expect(panel(page, 'oil')).toContainText('Hypothetical cumulative flow reduction: 5,000 demo oil units');
    await expect(panel(page, 'lng')).toContainText('Hypothetical cumulative flow reduction: 1,000 demo LNG units');
    await expect(liveRegion(page)).toHaveText(/^Illustrative demo\. /);
    expect((await liveRegion(page).innerText()).length).toBeLessThanOrEqual(150);
  });

  test('scope radios by arrow keys remove the other commodity panel', async ({ page }) => {
    await page.goto('/scenario-lab?mode=demo');
    await expect(panels(page)).toHaveCount(2);
    const both = page.getByRole('radio', { name: 'Both' });
    await tabTo(page, both);
    await page.keyboard.press('ArrowUp'); // lng
    await expect(page.getByRole('radio', { name: 'LNG' })).toBeChecked();
    await expect(panels(page)).toHaveCount(1);
    await expect(panel(page, 'oil')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText('demo oil units');
    await expect(liveRegion(page)).toHaveText(/^Illustrative demo\. /);
    expect((await liveRegion(page).innerText()).length).toBeLessThanOrEqual(150);
    await page.keyboard.press('ArrowUp'); // oil
    await expect(page.getByRole('radio', { name: 'Crude oil' })).toBeChecked();
    await expect(panels(page)).toHaveCount(1);
    await expect(panel(page, 'lng')).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText('demo LNG units');
    await expect(panel(page, 'oil')).toContainText('250 demo oil units per day');
    await expect(liveRegion(page)).toHaveText(/^Illustrative demo\. /);
  });

  test('magnitude 0 and 100 show labelled values', async ({ page }) => {
    await page.goto('/scenario-lab?mode=demo');
    await typeInto(page, MAG_LABEL, '0');
    await expect(panel(page, 'oil')).toContainText('Hypothetical daily flow reduction: 0 demo oil units per day');
    await typeInto(page, MAG_LABEL, '100');
    await expect(panel(page, 'oil')).toContainText('Hypothetical daily flow reduction: 1,000 demo oil units per day');
    await expect(exposureRow(page, 'oil', 'A')).toContainText('80 percent');
  });
});

test.describe('Task 9.5 Historical mode', () => {
  test('no synthetic text, "Source unavailable", and zero requests to /data/demo/', async ({ page }) => {
    const demoRequests: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/data/demo/')) demoRequests.push(r.url());
    });
    await page.goto('/scenario-lab');
    await expect(panels(page)).toHaveCount(2);
    const main = page.locator('main');
    await expect(main).toContainText('Source unavailable');
    await typeInto(page, MAG_LABEL, '50');
    await expect(liveRegion(page)).not.toHaveText(/^Illustrative demo\./);
    await tabTo(page, page.getByRole('radio', { name: 'Both' }));
    await page.keyboard.press('ArrowUp');
    await expect(panels(page)).toHaveCount(1);
    for (const text of ['demo oil units', 'demo LNG units', 'Demo Economy', 'Illustrative', 'No Source_Record']) {
      await expect(main).not.toContainText(text);
    }
    await expect(page.locator('main .demo-marker')).toHaveCount(0);
    expect(demoRequests).toEqual([]);
  });
});

test.describe('Task 9.5 demo data failure', () => {
  for (const kind of ['fulfill500', 'abort'] as const) {
    test(`${kind}: "Demo data unavailable" figures, no Curated values, demo mode kept, no axe violations`, async ({ page }) => {
      await page.route('**/data/demo/**', (route) =>
        kind === 'abort' ? route.abort() : route.fulfill({ status: 500, body: 'boom', contentType: 'text/plain' }),
      );
      await page.goto('/scenario-lab?mode=demo');
      await expect(panels(page)).toHaveCount(2);
      const oil = panel(page, 'oil');
      await expect(oil).toContainText(`Hypothetical daily flow reduction: ${DEMO_UNAVAILABLE}`);
      await expect(panel(page, 'lng')).toContainText(`Hypothetical cumulative flow reduction: ${DEMO_UNAVAILABLE}`);
      const main = page.locator('main');
      for (const text of ['Source unavailable', 'Reference period', 'Source:', 'demo oil units', 'demo LNG units']) {
        await expect(main).not.toContainText(text);
      }
      await expect(main).not.toContainText(/Historical|Hormuz/);
      expect(new URL(page.url()).searchParams.get('mode')).toBe('demo');
      await expect(page.getByRole('heading', { level: 2, name: 'Crude oil', exact: true })).toBeVisible();
      await expectNoAxeViolations(page);
    });
  }
});
