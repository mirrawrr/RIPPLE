import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations } from './helpers/axe';

/**
 * Task 10.1: Evidence_Panel and focus context against the production preview. Literals mirror
 * src/config/constants.ts on purpose. No item can be focused yet (Task 10.3 connects Scenario Lab
 * outputs), so these tests cover the open and close controls, focus, the general content, the demo
 * general content and accessibility. Focused-item content is covered by src/components/evidence/evidence.test.tsx.
 */
const OPEN = 'Open evidence panel';
const CLOSE = 'Close evidence panel';
const PANEL_NAME = 'Evidence panel';
const MAG_LABEL = 'Hypothetical percentage reduction in baseline transit flow';

const LIMITATIONS = [
  'Static historical data. Figures describe the stated reference periods, not current conditions.',
  'The disruption is a hypothetical percentage reduction in baseline transit flow, not measured capacity.',
  'No rerouting, pipeline bypass or stock drawdown is modelled (zero rerouting, zero pipeline bypass, zero stock drawdown).',
  'No price or economic modelling.',
  'No live vessel data.',
  'No prediction of events.',
  'Simplified, illustrative dependency indicator. Not a prediction of supply loss, economic damage, or commodity price changes.',
];
const DEMO_EXTRA = [
  'Synthetic data: every demo value is invented for illustration.',
  'Fictional economies: the demo economies do not exist and stand for no real country.',
];
const DEMO_NOTICE =
  'Synthetic illustrative data for demonstration only. No Source_Record exists for these values. They are not Historical Observations and make no claim about any real flow, economy, or dependency.';
const DEMO_NO_SOURCE = 'No Source_Record - synthetic illustrative value';
const NO_SOURCES = 'No sources are recorded in the loaded dataset.';

const VIEWS = [
  { label: 'Scenario Lab', path: '/scenario-lab' },
  { label: 'Explore', path: '/explore' },
  { label: 'Intelligence Brief', path: '/intelligence-brief' },
];

const panel = (page: Page) => page.locator('#evidence-panel');
const opener = (page: Page) => page.getByRole('main').getByRole('button', { name: /evidence panel$/ });
const panelClose = (page: Page) => panel(page).getByRole('button', { name: CLOSE });
const panelHeading = (page: Page) => panel(page).getByRole('heading', { level: 2, name: PANEL_NAME });
const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const search = (page: Page) => new URL(page.url()).search;

for (const view of VIEWS) {
  test.describe(`Evidence panel on ${view.label} (${view.path})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(view.path);
      await expect(h1(page)).toHaveText(view.label);
    });

    test('has an open control with an accessible name, and the panel is closed by default', async ({ page }) => {
      await expect(page.getByRole('main').getByRole('button', { name: OPEN, exact: true })).toHaveCount(1);
      await expect(opener(page)).toHaveAttribute('aria-expanded', 'false');
      await expect(opener(page)).toHaveAttribute('aria-controls', 'evidence-panel');
      await expect(panel(page)).toBeHidden();
      await expect(panel(page)).toHaveAttribute('hidden', '');
      await expect(panel(page).locator('button, a, h2')).toHaveCount(0);
      await expect(page.getByRole('complementary')).toHaveCount(0);
    });

    test('a closed panel is not in the tab order', async ({ page }) => {
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press('Tab');
        await expect(panel(page).locator(':focus')).toHaveCount(0);
      }
    });

    test('opening shows the limitations and the disclaimer, moves focus to the panel heading, and leaves the URL alone', async ({ page }) => {
      const before = search(page);
      await opener(page).click();
      await expect(opener(page)).toHaveAttribute('aria-expanded', 'true');
      await expect(opener(page)).toHaveText(CLOSE);
      const region = page.getByRole('complementary', { name: PANEL_NAME });
      await expect(region).toBeVisible();
      await expect(panelHeading(page)).toBeFocused();
      for (const text of LIMITATIONS) await expect(region.getByText(text, { exact: true })).toHaveCount(1);
      await expect(region.getByText(NO_SOURCES, { exact: true })).toBeVisible();
      await expect(region).not.toContainText(DEMO_NOTICE);
      await expect(region).not.toContainText(DEMO_NO_SOURCE);
      await expect(region).not.toContainText(/synthetic|fictional|illustrative demo/i);
      expect(search(page)).toBe(before);
    });

    test('the panel close button returns focus to the opener', async ({ page }) => {
      await opener(page).click();
      await expect(panelHeading(page)).toBeFocused();
      await panelClose(page).click();
      await expect(panel(page)).toBeHidden();
      await expect(opener(page)).toHaveText(OPEN);
      await expect(opener(page)).toBeFocused();
    });

    test('Enter and Space operate the open and close controls', async ({ page }) => {
      await opener(page).focus();
      await page.keyboard.press('Enter');
      await expect(panelHeading(page)).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(panelClose(page)).toBeFocused();
      await page.keyboard.press('Space');
      await expect(panel(page)).toBeHidden();
      await expect(opener(page)).toBeFocused();

      await page.keyboard.press('Space');
      await expect(panelHeading(page)).toBeFocused();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await expect(panel(page)).toBeHidden();
      await expect(opener(page)).toBeFocused();
    });

    test('the open control toggles the panel closed and keeps focus on itself', async ({ page }) => {
      await opener(page).click();
      await expect(panel(page)).toBeVisible();
      await opener(page).click();
      await expect(panel(page)).toBeHidden();
      await expect(opener(page)).toBeFocused();
    });

    test('opening does not announce anything in the live region', async ({ page }) => {
      const live = page.locator('[aria-live="polite"]');
      const before = await live.innerText();
      await opener(page).click();
      await expect(panel(page)).toBeVisible();
      await expect(live).toHaveText(before);
    });

    test('axe finds no WCAG 2.2 A/AA violations with the panel open (Historical)', async ({ page }) => {
      await opener(page).click();
      await expect(panelHeading(page)).toBeFocused();
      await expectNoAxeViolations(page);
    });

    test('landmarks stay single with the panel open, plus one complementary region', async ({ page }) => {
      await opener(page).click();
      await expect(panel(page)).toBeVisible();
      await expect(page.getByRole('banner')).toHaveCount(1);
      await expect(page.getByRole('navigation')).toHaveCount(1);
      await expect(page.getByRole('main')).toHaveCount(1);
      await expect(page.getByRole('contentinfo')).toHaveCount(1);
      await expect(page.getByRole('complementary')).toHaveCount(1);
      await expect(h1(page)).toHaveCount(1);
    });
  });

  test.describe(`Evidence panel in demo mode on ${view.label}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`${view.path}?mode=demo`);
      await expect(h1(page)).toHaveText(view.label);
      await opener(page).click();
      await expect(panelHeading(page)).toBeFocused();
    });

    test('shows the Demo_Data_Notice, the no-source text and the demo limitations, and nothing Historical or sourced', async ({ page }) => {
      const region = page.getByRole('complementary', { name: PANEL_NAME });
      await expect(region.getByText(DEMO_NOTICE, { exact: true })).toBeVisible();
      await expect(region.getByText(DEMO_NO_SOURCE, { exact: true })).toBeVisible();
      for (const text of [...LIMITATIONS, ...DEMO_EXTRA]) await expect(region.getByText(text, { exact: true })).toHaveCount(1);
      await expect(region.locator('.class-label')).toHaveCount(0);
      await expect(region.locator('[data-class="Historical"]')).toHaveCount(0);
      const text = await region.innerText();
      expect(text.replace(DEMO_NOTICE, '')).not.toContain('Historical');
      await expect(region).not.toContainText(NO_SOURCES);
      await expect(region).not.toContainText(/verification status|licence|attribution|source link|reference period ended/i);
      await expect(region.locator('a')).toHaveCount(0);
    });

    test('axe finds no WCAG 2.2 A/AA violations with the panel open (demo)', async ({ page }) => {
      await expectNoAxeViolations(page);
    });
  });
}

test('the opener was removed: closing after a View change returns focus to the new View h1', async ({ page }) => {
  await page.goto('/scenario-lab');
  await opener(page).click();
  await expect(panelHeading(page)).toBeFocused();
  await page.getByRole('navigation').getByRole('link', { name: 'Explore', exact: true }).click();
  await expect(h1(page)).toHaveText('Explore');
  // The panel stays open across Views and the Scenario Lab button that opened it is gone.
  await expect(panel(page)).toBeVisible();
  await expect(opener(page)).toHaveText(CLOSE);
  await panelClose(page).click();
  await expect(panel(page)).toBeHidden();
  await expect(h1(page)).toBeFocused();
});

test('closing on the Overview (no open control there) returns focus to its h1', async ({ page }) => {
  await page.goto('/explore');
  await opener(page).click();
  await page.getByRole('navigation').getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(h1(page)).toHaveText('Overview');
  await expect(page.getByRole('main').getByRole('button', { name: /evidence panel$/ })).toHaveCount(0);
  await panelClose(page).click();
  await expect(h1(page)).toBeFocused();
});

test('opening and closing leave the URL and the Active_Scenario unchanged', async ({ page }) => {
  await page.goto('/scenario-lab');
  await page.getByLabel(MAG_LABEL).fill('40');
  await expect(page.locator('main .commodity-panel')).toHaveCount(2);
  await expect.poll(() => search(page)).toContain('40');
  const before = search(page);
  await opener(page).click();
  await expect(panel(page)).toBeVisible();
  expect(search(page)).toBe(before);
  await expect(page.getByLabel(MAG_LABEL)).toHaveValue('40');
  await panelClose(page).click();
  expect(search(page)).toBe(before);
  await expect(page.getByLabel(MAG_LABEL)).toHaveValue('40');
});

test('the panel sits beside the content from 768 px and below it at narrow widths', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/explore');
  await opener(page).click();
  const wide = {
    main: (await page.getByRole('main').boundingBox())!,
    aside: (await panel(page).boundingBox())!,
  };
  expect(wide.aside.x).toBeGreaterThanOrEqual(wide.main.x + wide.main.width - 1);

  await page.setViewportSize({ width: 390, height: 844 });
  const narrow = {
    main: (await page.getByRole('main').boundingBox())!,
    aside: (await panel(page).boundingBox())!,
  };
  expect(narrow.aside.y).toBeGreaterThanOrEqual(narrow.main.y + narrow.main.height - 1);
  expect(narrow.aside.x + narrow.aside.width).toBeLessThanOrEqual(390 + 1);
});
