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
