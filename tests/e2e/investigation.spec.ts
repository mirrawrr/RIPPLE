import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations } from './helpers/axe';

/**
 * Task 23.2: the Overview landing and the Hormuz investigation page in the production preview (port 4173).
 * Literals mirror src/ on purpose: the spec must not import production code.
 */
test.describe.configure({ timeout: 90_000 });

const TITLE = 'Strait of Hormuz: What happens when a major energy chokepoint is disrupted?';
const VISION = 'Understand an interconnected universe.';
const TAGLINE = 'One event. A thousand consequences.';
const INVESTIGATION = '/investigations/hormuz';
const EIA = 'https://www.eia.gov/international/analysis/special-topics/World_Oil_Transit_Chokepoints';
const SECTIONS = [
  'What is being examined?',
  'Why does this location matter?',
  'What are the possible political and strategic explanations?',
  'Which economic systems could be affected?',
  'How could the effects spread?',
  'What is known, uncertain or disputed?',
  'Explore the scenario',
];

const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const main = (page: Page) => page.getByRole('main');
const banner = (page: Page) => page.getByRole('region', { name: 'Demo mode banner' });
/** Browser globals as seen from this Node-typed spec (tests/e2e has no DOM lib). */
type Win = { innerWidth: number; document: { documentElement: { scrollWidth: number } } };
const scrollWidthOf = (page: Page) => page.evaluate(() => (globalThis as unknown as Win).document.documentElement.scrollWidth);
const innerWidthOf = (page: Page) => page.evaluate(() => (globalThis as unknown as Win).innerWidth);
const liveRegion = (page: Page) => page.locator('[aria-live="polite"]');
/** Heading levels inside <main>, in document order. */
const headingLevels = (page: Page) =>
  main(page)
    .locator('h1, h2, h3, h4, h5, h6')
    .evaluateAll((els) => els.filter((e) => e.getClientRects().length > 0).map((e) => Number(e.tagName.slice(1))));
const HISTORICAL_LEGEND_DEFINITION = 'Recorded in a cited source for a stated period.';
const HISTORICAL_CLASS_DEFINITION = 'Recorded in a cited source for a stated reference period.';
const SECTION_PENDING = 'Evidence pending for every statement in this section: no verified source is recorded for any of them.';

test.describe('Overview', () => {
  test('shows the vision, tagline, scope, featured investigation and call-to-actions', async ({ page }) => {
    await page.goto('/');
    await expect(h1(page)).toHaveText('Overview');
    await expect(main(page).getByText(VISION)).toBeVisible();
    await expect(main(page).getByText(TAGLINE)).toBeVisible();
    await expect(main(page).getByText('This first version covers only the Strait of Hormuz, crude oil and LNG.')).toBeVisible();
    await expect(main(page).getByRole('heading', { level: 2, name: TITLE })).toBeVisible();
    await expect(main(page).getByRole('link', { name: 'Open the investigation' })).toBeVisible();
    await expect(main(page).getByRole('link', { name: 'Open the map in Explore' })).toBeVisible();
    await expect(main(page).getByRole('link', { name: 'Try the scenario in Scenario Lab' })).toBeVisible();
    await expect(main(page).getByText('RIPPLE uses curated static data. It has no live vessel tracking and makes no forecasts.')).toBeVisible();
    for (const label of ['Historical', 'Hypothetical', 'Calculated']) {
      await expect(main(page).locator('dt', { hasText: new RegExp(`^${label}$`) })).toBeVisible();
    }
  });

  test('Historical baselines read "Source unavailable" and show no number', async ({ page }) => {
    await page.goto('/');
    const items = main(page).locator('.baseline-item');
    await expect(items).toHaveCount(2);
    for (let i = 0; i < 2; i++) {
      await expect(items.nth(i)).toContainText('Source unavailable');
      expect(await items.nth(i).innerText()).not.toMatch(/\d/);
    }
  });

  test('demo mode shows Illustrative baselines and no Historical label or definition', async ({ page }) => {
    await page.goto('/?mode=demo');
    await expect(banner(page)).toBeVisible();
    const items = main(page).locator('.baseline-item');
    await expect(items.first()).toContainText('Illustrative', { timeout: 15_000 });
    await expect(items.first()).toContainText('No Source_Record - synthetic illustrative value');
    await expect(main(page).locator('dt', { hasText: /^Historical$/ })).toHaveCount(0);
    await expect(main(page).locator('dt', { hasText: /^Illustrative$/ })).toBeVisible();
    await expect(main(page)).not.toContainText('Source unavailable');
    await expect(main(page)).not.toContainText('Verified historical data');
    await expect(main(page)).not.toContainText(HISTORICAL_CLASS_DEFINITION);
  });

  test('the featured card opens the investigation; the scenario and mode are kept', async ({ page }) => {
    await page.goto('/?m=40&d=10&c=oil&mode=demo');
    await main(page).getByRole('link', { name: 'Open the investigation' }).click();
    await expect(page).toHaveURL(new RegExp(`${INVESTIGATION}\\?m=40&d=10&c=oil&mode=demo$`));
    await expect(h1(page)).toHaveText(TITLE);
    await expect(banner(page)).toBeVisible();
  });

  test('the call-to-actions keep the scenario and open Explore and Scenario Lab', async ({ page }) => {
    await page.goto('/?m=40&d=10&c=oil');
    await main(page).getByRole('link', { name: 'Open the map in Explore' }).click();
    await expect(page).toHaveURL(/\/explore\?m=40&d=10&c=oil$/);
    await expect(h1(page)).toHaveText('Explore');
    await expect(page.locator('canvas.maplibregl-canvas')).toHaveCount(1, { timeout: 40_000 });
    await page.goBack();
    await main(page).getByRole('link', { name: 'Try the scenario in Scenario Lab' }).click();
    await expect(page).toHaveURL(/\/scenario-lab\?m=40&d=10&c=oil$/);
    await expect(h1(page)).toHaveText('Scenario Lab');
  });
});

test.describe('investigation page', () => {
  test('direct load and reload show the title, six sections and the Overview as the current page', async ({ page }) => {
    await page.goto(INVESTIGATION);
    await expect(h1(page)).toHaveText(TITLE);
    await expect(h1(page)).toHaveCount(1);
    for (const heading of SECTIONS) {
      await expect(main(page).getByRole('heading', { level: 2, name: heading })).toBeVisible();
    }
    await expect(page.getByRole('navigation').locator('a[aria-current="page"]')).toHaveText('Overview');
    await page.reload();
    await expect(h1(page)).toHaveText(TITLE);
    await page.goto(`${INVESTIGATION}?mode=demo`);
    await expect(h1(page)).toHaveText(TITLE);
    await expect(banner(page)).toBeVisible();
    await page.reload();
    await expect(page).toHaveURL(/mode=demo/);
    await expect(banner(page)).toBeVisible();
  });

  test('every statement shows one classification label; a shared pending status is stated once per section', async ({ page }) => {
    await page.goto(INVESTIGATION);
    const statements = main(page).locator('.classified-statement');
    const total = await statements.count();
    expect(total).toBeGreaterThan(10);
    await expect(main(page).locator('.classified-statement .classification-badge')).toHaveCount(total);
    await expect(main(page).locator('.classified-statement[data-evidence="pending"]')).toHaveCount(total);
    // Every section here is entirely evidence-pending: one visible section notice each, none per statement.
    const sections = main(page).locator('.investigation-section');
    await expect(sections).toHaveCount(SECTIONS.length);
    for (let i = 0; i < SECTIONS.length; i++) {
      if (SECTIONS[i] === 'How could the effects spread?') {
        // The network has no statements; it states the pending status once for the whole network (Task 23.3).
        await expect(sections.nth(i).locator('[data-evidence-scope="network"]')).toHaveCount(1);
        continue;
      }
      await expect(sections.nth(i).locator('[data-evidence-scope="section"]')).toHaveText(SECTION_PENDING);
    }
    await expect(main(page).locator('.classified-statement .evidence-pending')).toHaveCount(0);
  });

  test('the legend lists five labels in Historical mode and omits the Historical one in demo mode', async ({ page }) => {
    await page.goto(INVESTIGATION);
    const dts = main(page).locator('.label-legend dt');
    await expect(dts).toHaveText(['Verified historical data', 'Illustrative demo', 'Analytical interpretation', 'Hypothetical scenario', 'Source unavailable']);
    await page.goto(`${INVESTIGATION}?mode=demo`);
    await expect(banner(page)).toBeVisible();
    await expect(dts).toHaveText(['Illustrative demo', 'Analytical interpretation', 'Hypothetical scenario', 'Source unavailable']);
    await expect(main(page)).not.toContainText('Verified historical data');
    await expect(main(page)).not.toContainText(HISTORICAL_LEGEND_DEFINITION);
  });

  test('arriving on the investigation and back announces each page through the single live region', async ({ page }) => {
    await page.goto('/');
    await expect(h1(page)).toHaveText('Overview');
    await expect(liveRegion(page)).toHaveCount(1);
    await main(page).getByRole('link', { name: 'Open the investigation' }).click();
    await expect(h1(page)).toHaveText(TITLE);
    await expect(liveRegion(page)).toHaveText(TITLE);
    await main(page).getByRole('link', { name: 'Back to the Overview' }).click();
    await expect(h1(page)).toHaveText('Overview');
    await expect(liveRegion(page)).toHaveText('Overview');
    await page.goBack();
    await expect(h1(page)).toHaveText(TITLE);
    await expect(liveRegion(page)).toHaveText(TITLE);
    await expect(liveRegion(page)).toHaveCount(1);
  });

  test('states the hypothetical framing and the gold caveat, and the network replaces the placeholder', async ({ page }) => {
    await page.goto(INVESTIGATION);
    await expect(main(page)).toContainText('does not claim that any disruption is happening now');
    await expect(main(page)).toContainText('no automatic relationship with oil');
    await expect(main(page).locator('[data-upcoming="true"]')).toHaveCount(0);
    await expect(main(page)).not.toContainText('coming next');
    await expect(main(page).locator('[data-network="true"]')).toHaveCount(1);
    expect(await main(page).innerText()).not.toMatch(/[$\u20AC\u00A3]|\bloss\b|shortfall/i);
  });

  test('the external citation opens a new tab safely and carries no figure', async ({ page }) => {
    await page.goto(INVESTIGATION);
    const link = main(page).getByRole('link', { name: /World Oil Transit Chokepoints/ });
    await expect(link).toHaveAttribute('href', EIA);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /noopener/);
    await expect(main(page)).toContainText("Source unavailable in RIPPLE's dataset");
  });

  test('"View the strait on the map" opens Explore with the map canvas', async ({ page }) => {
    await page.goto(INVESTIGATION);
    await main(page).getByRole('link', { name: 'View the strait on the map' }).click();
    await expect(page).toHaveURL(/\/explore\?m=25&d=7&c=both$/);
    await expect(h1(page)).toHaveText('Explore');
    await expect(page.locator('canvas.maplibregl-canvas')).toHaveCount(1, { timeout: 40_000 });
  });

  test('the Scenario Lab link keeps m, d and c and switches to demo mode', async ({ page }) => {
    await page.goto(`${INVESTIGATION}?m=40&d=10&c=oil`);
    await expect(main(page)).toContainText('a hypothetical 40% reduction in baseline transit flow for 10 days, for crude oil.');
    await main(page).getByRole('link', { name: 'Open the Scenario Lab with illustrative demo data' }).click();
    await expect(page).toHaveURL(/\/scenario-lab\?m=40&d=10&c=oil&mode=demo$/);
    await expect(h1(page)).toHaveText('Scenario Lab');
    await expect(banner(page)).toBeVisible();
  });

  test('the Evidence_Panel opens from the page in general mode', async ({ page }) => {
    await page.goto(INVESTIGATION);
    await page.getByRole('button', { name: 'Open evidence panel' }).click();
    await expect(page.getByRole('complementary', { name: 'Evidence panel' })).toBeVisible();
  });

  test('"Back to the Overview" returns to the Overview', async ({ page }) => {
    await page.goto(`${INVESTIGATION}?m=40`);
    await main(page).getByRole('link', { name: 'Back to the Overview' }).click();
    await expect(h1(page)).toHaveText('Overview');
    await expect(page).toHaveURL(/\/\?m=40&d=7&c=both$/);
  });

  test('keyboard: focus order is skip link, mode toggle, navigation, Evidence_Panel control, then content; focus is visible', async ({ page }) => {
    await page.goto(INVESTIGATION);
    await expect(h1(page)).toHaveText(TITLE);
    const seen: string[] = [];
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press('Tab');
      const info = await page.locator(':focus').evaluate((e) => {
        const s = e.ownerDocument.defaultView!.getComputedStyle(e);
        return { name: (e.textContent || '').trim().slice(0, 40), outline: `${s.outlineStyle} ${s.outlineWidth}` };
      });
      expect(info.outline, `focus ring on "${info.name}"`).not.toMatch(/^none|\s0px$/);
      seen.push(info.name);
    }
    expect(seen[0]).toBe('Skip to main content');
    const iNav = seen.indexOf('Intelligence Brief');
    const iEvidence = seen.indexOf('Open evidence panel');
    expect(iNav).toBeGreaterThan(0);
    expect(iEvidence).toBeGreaterThan(iNav);
    expect(seen.some((n) => n.startsWith('U.S. Energy') || n.startsWith('View the strait'))).toBe(true);
  });
});

for (const mode of ['historical', 'demo'] as const) {
  const q = mode === 'demo' ? '?mode=demo' : '';
  test.describe(`${mode} mode: accessibility and layout`, () => {
    test(`axe: no WCAG 2.2 A/AA violations on the Overview and the investigation`, async ({ page }) => {
      await page.goto(`/${q}`);
      await expect(h1(page)).toHaveText('Overview');
      if (mode === 'demo') await expect(main(page).locator('.baseline-item').first()).toContainText('Illustrative', { timeout: 15_000 });
      await expectNoAxeViolations(page);
      await page.goto(`${INVESTIGATION}${q}`);
      await expect(h1(page)).toHaveText(TITLE);
      await expectNoAxeViolations(page);
      await page.getByRole('button', { name: 'Open evidence panel' }).click();
      await expect(page.getByRole('complementary', { name: 'Evidence panel' })).toBeVisible();
      await expectNoAxeViolations(page);
    });

    for (const width of [390, 320]) {
      test(`no horizontal scroll at ${width} px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        for (const path of [`/${q}`, `${INVESTIGATION}${q}`]) {
          await page.goto(path);
          await expect(h1(page)).toBeVisible();
          expect(await scrollWidthOf(page), path).toBeLessThanOrEqual(await innerWidthOf(page));
        }
      });
    }

    test('one h1, no skipped heading level and the four shell landmarks on each page', async ({ page }) => {
      for (const path of [`/${q}`, `${INVESTIGATION}${q}`]) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        const levels = await headingLevels(page);
        expect(levels[0], path).toBe(1);
        levels.forEach((l, i) => {
          if (i > 0) expect(l - levels[i - 1], `${path} heading ${i}`).toBeLessThanOrEqual(1);
        });
        await expect(page.getByRole('banner')).toHaveCount(1);
        await expect(page.getByRole('navigation')).toHaveCount(1);
        await expect(page.getByRole('main')).toHaveCount(1);
        await expect(page.getByRole('contentinfo')).toHaveCount(1);
      }
    });
  });
}
