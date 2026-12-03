import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations } from './helpers/axe';

/**
 * Task 23.3: the consequence network on the Hormuz investigation page, in the production preview (port 4173).
 * Literals mirror src/ on purpose: the spec must not import production code.
 */
test.describe.configure({ timeout: 90_000 });

const INVESTIGATION = '/investigations/hormuz';
const GOLD_CAVEAT =
  'Oil disruptions do not automatically raise gold prices. Gold is influenced by real yields, monetary policy, currency movements and risk preferences.';
const NODE_LABELS = [
  'Maritime disruption',
  'Shipping and trade',
  'Crude oil transit',
  'LNG transit',
  'Energy costs',
  'Inflation and economic pressures',
  'Country and industry exposure',
  'Financial markets',
  'Gold',
];

const main = (page: Page) => page.getByRole('main');
const network = (page: Page) => page.locator('[data-network="true"]');
const nodes = (page: Page) => network(page).locator('.network-node');
const node = (page: Page, label: string) => network(page).locator('.network-node', { hasText: new RegExp(`^${label}`) });
const detail = (page: Page) => network(page).locator('.network-detail');
const detailHeading = (page: Page) => detail(page).getByRole('heading', { level: 3 });
const banner = (page: Page) => page.getByRole('region', { name: 'Demo mode banner' });
const liveRegion = (page: Page) => page.locator('[aria-live="polite"]');

/** Browser globals as seen from this Node-typed spec (tests/e2e has no DOM lib). */
type Win = { innerWidth: number; document: { documentElement: { scrollWidth: number } } };
const scrollWidthOf = (page: Page) => page.evaluate(() => (globalThis as unknown as Win).document.documentElement.scrollWidth);
const innerWidthOf = (page: Page) => page.evaluate(() => (globalThis as unknown as Win).innerWidth);

async function open(page: Page, path = INVESTIGATION): Promise<void> {
  await page.goto(path);
  await expect(network(page)).toBeVisible();
  await expect(nodes(page)).toHaveCount(NODE_LABELS.length);
}

test.describe('the network', () => {
  test('is drawn with nine nodes, ten relationships, a legend and the possible-mechanisms statement', async ({ page }) => {
    await open(page);
    const section = main(page).locator('[data-section="network"]');
    await expect(section.getByRole('heading', { level: 2, name: 'How could the effects spread?' })).toBeVisible();
    await expect(section).toContainText('possible transmission mechanisms, not predictions');
    await expect(section.locator('.section-lead')).toBeVisible();
    await expect(network(page).locator('svg.network-edges')).toHaveAttribute('aria-hidden', 'true');
    await expect(network(page).locator('.network-edge')).toHaveCount(10);
    await expect(network(page).locator('.network-edge-arrow')).toHaveCount(10);
    for (const label of NODE_LABELS) await expect(node(page, label)).toBeVisible();
    const legend = network(page).locator('.network-legend');
    for (const t of ['Modelled', 'Hypothetical', 'Not yet established', 'solid line', 'dashed line', 'dotted line']) {
      await expect(legend).toContainText(t);
    }
    await expect(network(page)).toContainText('Evidence pending for every node and relationship in this network');
    await expect(network(page)).toContainText('No relationship in this network is observed');
    await expect(detailHeading(page)).toHaveText('Nothing selected');
  });

  test('every node has the accessible name "label, classification" and one Tab stop', async ({ page }) => {
    await open(page);
    await expect(page.getByRole('button', { name: 'Crude oil transit, Hypothetical scenario, evidence pending' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Gold, Source unavailable, evidence pending' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Energy costs, Analytical interpretation, evidence pending' })).toBeVisible();
    await expect(network(page).locator('.network-node[tabindex="0"]')).toHaveCount(1);
    await expect(network(page).locator('.network-node[tabindex="-1"]')).toHaveCount(NODE_LABELS.length - 1);
  });

  test('clicking a node updates the detail, highlights its edges and dims everything else', async ({ page }) => {
    await open(page);
    await node(page, 'Energy costs').click();
    await expect(detailHeading(page)).toHaveText('Energy costs');
    await expect(node(page, 'Energy costs')).toHaveAttribute('aria-pressed', 'true');
    await expect(node(page, 'Energy costs')).toHaveAttribute('data-selected', 'true');
    await expect(network(page).locator('.network-edge[data-highlighted="true"]')).toHaveCount(5);
    await expect(network(page).locator('.network-edge[data-dimmed="true"]')).toHaveCount(5);
    await expect(network(page).locator('.network-node[data-related="true"]')).toHaveCount(5);
    await expect(node(page, 'Gold')).toHaveAttribute('data-dimmed', 'true');
    for (const t of ['Why this may matter', 'Other factors that could change the outcome', 'Analytical interpretation', 'Show evidence']) {
      await expect(detail(page)).toContainText(t);
    }
    await expect(detail(page)).toContainText('Evidence pending: no verified source is recorded for this node.');
    await expect(detail(page).locator('.network-relationship')).toHaveCount(5);
    expect(await detail(page).innerText()).not.toMatch(/\d/);
    // Switching nodes updates the detail; an edge from the detail selects that relationship.
    await node(page, 'Financial markets').click();
    await expect(detailHeading(page)).toHaveText('Financial markets');
    await detail(page).getByRole('button', { name: 'Show relationship: Inflation and economic pressures to Financial markets' }).click();
    await expect(detailHeading(page)).toHaveText('Inflation and economic pressures to Financial markets');
    await expect(network(page).locator('.network-edge[data-highlighted="true"]')).toHaveCount(1);
    await expect(detail(page)).toContainText('Hypothetical');
    await expect(detail(page)).toContainText('Dashed line');
  });

  test('keyboard: one Tab stop, arrow keys move, Enter and Space select, Escape clears, Tab leaves the set', async ({ page }) => {
    await open(page);
    // Start sequential navigation just before the node set. (A click on plain text focuses <main tabindex=-1>,
    // so Tab would start from the top of main instead.)
    await network(page)
      .locator('.network-hint')
      .evaluate((el) => {
        const hint = el as unknown as { tabIndex: number; focus: () => void };
        hint.tabIndex = -1;
        hint.focus();
      });
    await page.keyboard.press('Tab');
    await expect(node(page, 'Maritime disruption')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(node(page, 'Shipping and trade')).toBeFocused();
    await expect(node(page, 'Shipping and trade')).toHaveAttribute('tabindex', '0');
    await expect(node(page, 'Maritime disruption')).toHaveAttribute('tabindex', '-1');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowRight');
    await expect(node(page, 'LNG transit')).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(node(page, 'Crude oil transit')).toBeFocused();
    // Moving does not select.
    await expect(detailHeading(page)).toHaveText('Nothing selected');
    await page.keyboard.press('Enter');
    await expect(detailHeading(page)).toHaveText('Crude oil transit');
    await expect(node(page, 'Crude oil transit')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('End');
    await expect(node(page, 'Gold')).toBeFocused();
    await page.keyboard.press('Space');
    await expect(detailHeading(page)).toHaveText('Gold');
    await page.keyboard.press('Home');
    await expect(node(page, 'Maritime disruption')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(detailHeading(page)).toHaveText('Nothing selected');
    await expect(network(page).locator('.network-edge[data-highlighted="true"]')).toHaveCount(0);
    await expect(network(page).locator('.network-node[aria-pressed="true"]')).toHaveCount(0);
    // One Tab leaves the whole node set; Shift+Tab returns to the node that holds the Tab stop.
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => (globalThis as unknown as { document: { activeElement: { className: string } | null } }).document.activeElement?.className ?? '')).not.toContain('network-node');
    await page.keyboard.press('Shift+Tab');
    await expect(node(page, 'Maritime disruption')).toBeFocused();
  });

  test('selecting announces through the single live region', async ({ page }) => {
    await open(page);
    await expect(liveRegion(page)).toHaveCount(1);
    await node(page, 'Energy costs').click();
    await expect(liveRegion(page)).toHaveText('Selected: Energy costs, Analytical interpretation.');
    await expect(liveRegion(page)).toHaveCount(1);
  });

  test('Show evidence opens the Evidence_Panel on the selected node', async ({ page }) => {
    await open(page);
    await node(page, 'Energy costs').click();
    await detail(page).getByRole('button', { name: 'Show evidence' }).click();
    const panel = page.getByRole('complementary', { name: 'Evidence panel' });
    await expect(panel).toBeVisible();
    await expect(panel).toContainText('Energy costs');
    await expect(panel).toContainText('Other factor that could change the outcome');
    await panel.getByRole('button', { name: 'Close evidence panel' }).click();
    await expect(panel).toBeHidden();
    await expect(detail(page).getByRole('button', { name: 'Show evidence' })).toBeFocused();
  });

  test('gold is a separate node linked only to Financial markets and carries the caveat', async ({ page }) => {
    await open(page);
    await node(page, 'Gold').click();
    await expect(detailHeading(page)).toHaveText('Gold');
    await expect(detail(page)).toContainText(GOLD_CAVEAT);
    await expect(network(page).locator('.network-edge[data-highlighted="true"]')).toHaveCount(1);
    await expect(detail(page).locator('.network-relationship')).toHaveCount(1);
    await expect(detail(page).locator('.network-relationship')).toContainText('Not yet established');
    await expect(detail(page).locator('.network-relationship')).toContainText('Could be affected by Financial markets');
    await expect(network(page).locator('.network-edge[data-relationship="not-yet-established"]')).toHaveCount(1);
  });

  test('the text list holds the same nodes and relationships and selects like the drawing', async ({ page }) => {
    await open(page);
    const list = network(page).locator('details.network-text-list');
    await expect(list).not.toHaveAttribute('open', '');
    await list.getByText('Read the network as a text list').click();
    await expect(list.locator('.text-list-nodes li')).toHaveCount(9);
    await expect(list.locator('.text-list-edges li')).toHaveCount(10);
    await expect(list.locator('.text-list-edges li').first()).toContainText('could change how ships are routed');
    await list.locator('.text-list-nodes li[data-node-id="node-lng"] button').click();
    await expect(detailHeading(page)).toHaveText('LNG transit');
    await expect(node(page, 'LNG transit')).toHaveAttribute('aria-pressed', 'true');
    await list.locator('.text-list-edges li[data-edge-id="edge-markets-gold"] button').click();
    await expect(detailHeading(page)).toHaveText('Financial markets to Gold');
    await expect(network(page).locator('.network-edge[data-highlighted="true"]')).toHaveCount(1);
  });

  test('clicking an edge selects the relationship', async ({ page }) => {
    await open(page);
    await network(page).locator('.network-edge[data-edge-id="edge-markets-gold"] .network-edge-hit').click({ force: true });
    await expect(detailHeading(page)).toHaveText('Financial markets to Gold');
  });

  test('direct load and reload show the network', async ({ page }) => {
    await open(page, `${INVESTIGATION}?m=40&d=10&c=oil`);
    await page.reload();
    await expect(nodes(page)).toHaveCount(NODE_LABELS.length);
    await open(page, `${INVESTIGATION}?mode=demo`);
    await page.reload();
    await expect(banner(page)).toBeVisible();
    await expect(nodes(page)).toHaveCount(NODE_LABELS.length);
  });
});

test.describe('scenario link', () => {
  test('demo mode: the oil node shows the view-model figures for oil only, labelled, and links to the Scenario Lab', async ({ page }) => {
    await open(page, `${INVESTIGATION}?m=40&d=10&c=both&mode=demo`);
    await expect(banner(page)).toBeVisible();
    await node(page, 'Crude oil transit').click();
    const block = detail(page).locator('.network-scenario');
    await expect(block).toBeVisible();
    await expect(block).toContainText('demo oil units per day', { timeout: 15_000 });
    await expect(block).not.toContainText('demo LNG units');
    await expect(block.locator('.demo-marker').first()).toHaveText('Illustrative demo');
    await expect(block.locator('.class-label').first()).toBeVisible();
    await expect(block).toContainText('Hypothetical daily flow reduction');
    await expect(block).toContainText('Hypothetical cumulative flow reduction');
    const link = block.getByRole('link', { name: 'Open the Scenario Lab' });
    await expect(link).toHaveAttribute('href', /\/scenario-lab\?m=40&d=10&c=both&mode=demo$/);
    // The same page shows LNG separately.
    await node(page, 'LNG transit').click();
    await expect(detail(page).locator('.network-scenario')).toContainText('demo LNG units');
    await expect(detail(page).locator('.network-scenario')).not.toContainText('demo oil units');
    // Other nodes carry no number.
    await node(page, 'Energy costs').click();
    expect(await detail(page).innerText()).not.toMatch(/\d/);
    await node(page, 'Crude oil transit').click();
    await block.getByRole('link', { name: 'Open the Scenario Lab' }).click();
    await expect(page).toHaveURL(/\/scenario-lab\?m=40&d=10&c=both&mode=demo$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Scenario Lab');
  });

  test('demo mode: a commodity outside the scenario scope shows no figure', async ({ page }) => {
    await open(page, `${INVESTIGATION}?m=25&d=7&c=oil&mode=demo`);
    await node(page, 'LNG transit').click();
    await expect(detail(page).locator('.network-scenario')).toContainText('outside the current scenario');
    await expect(detail(page).locator('.network-scenario')).not.toContainText('demo LNG units');
  });

  test('Historical mode: the oil and LNG nodes show "Source unavailable", no number and no demo content', async ({ page }) => {
    await open(page);
    for (const label of ['Crude oil transit', 'LNG transit']) {
      await node(page, label).click();
      const block = detail(page).locator('.network-scenario');
      await expect(block).toContainText('Source unavailable', { timeout: 15_000 });
      const text = await block.innerText();
      expect(text).not.toMatch(/\d/);
      // The only demo wording allowed is the labelled link that leaves for demo mode (asserted below).
      expect(text.replace('Try the Scenario Lab with illustrative demo data', '')).not.toMatch(/demo|Illustrative/i);
      await expect(block.locator('.demo-marker')).toHaveCount(0);
      await expect(block.getByRole('link', { name: 'Try the Scenario Lab with illustrative demo data' })).toHaveAttribute('href', /mode=demo$/);
    }
    // The header always offers "Switch to Illustrative demo mode"; what must be absent is the demo-mode banner.
    await expect(banner(page)).toHaveCount(0);
  });

  test('a node without a scenario link shows no scenario block', async ({ page }) => {
    await open(page, `${INVESTIGATION}?mode=demo`);
    await node(page, 'Inflation and economic pressures').click();
    await expect(detail(page).locator('.network-scenario')).toHaveCount(0);
  });
});

test.describe('touch', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('tapping a node selects it; targets are at least 44 px', async ({ page }) => {
    await open(page);
    await expect(network(page)).toHaveAttribute('data-layout', 'narrow');
    for (const label of NODE_LABELS) {
      const box = await node(page, label).boundingBox();
      expect(box, label).not.toBeNull();
      expect(box!.height, `${label} height`).toBeGreaterThanOrEqual(44);
      expect(box!.width, `${label} width`).toBeGreaterThanOrEqual(44);
    }
    await node(page, 'Crude oil transit').tap();
    await expect(detailHeading(page)).toHaveText('Crude oil transit');
    await expect(node(page, 'Crude oil transit')).toHaveAttribute('aria-pressed', 'true');
  });
});

for (const mode of ['historical', 'demo'] as const) {
  const q = mode === 'demo' ? '?mode=demo' : '';
  test.describe(`${mode} mode: accessibility and layout`, () => {
    test('axe: no WCAG 2.2 A/AA violations with nothing, a node and a relationship selected, and with the text list open', async ({ page }) => {
      await open(page, `${INVESTIGATION}${q}`);
      await expectNoAxeViolations(page);
      await node(page, 'Crude oil transit').click();
      await expect(detailHeading(page)).toHaveText('Crude oil transit');
      if (mode === 'demo') await expect(detail(page).locator('.network-scenario')).toContainText('demo oil units', { timeout: 15_000 });
      else await expect(detail(page).locator('.network-scenario')).toContainText('Source unavailable', { timeout: 15_000 });
      await expectNoAxeViolations(page);
      await node(page, 'Gold').click();
      await expectNoAxeViolations(page);
      await detail(page).getByRole('button', { name: 'Show relationship: Financial markets to Gold' }).click();
      await network(page).locator('details.network-text-list summary').click();
      await expectNoAxeViolations(page);
      await detail(page).getByRole('button', { name: 'Show evidence' }).click();
      await expect(page.getByRole('complementary', { name: 'Evidence panel' })).toBeVisible();
      await expectNoAxeViolations(page);
    });

    for (const width of [390, 320]) {
      test(`no horizontal scroll at ${width} px, with and without a selection; labels stay inside the viewport`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await open(page, `${INVESTIGATION}${q}`);
        await expect(network(page)).toHaveAttribute('data-layout', 'narrow');
        expect(await scrollWidthOf(page)).toBeLessThanOrEqual(await innerWidthOf(page));
        for (const label of ['Maritime disruption', 'Country and industry exposure', 'Gold']) {
          await node(page, label).click();
          expect(await scrollWidthOf(page), label).toBeLessThanOrEqual(await innerWidthOf(page));
          await expect(detailHeading(page)).toHaveText(label);
        }
        // No node label is clipped by its own box.
        const clipped = await nodes(page).evaluateAll((els) => els.filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).length);
        expect(clipped).toBe(0);
        const box = await network(page).locator('.network-canvas').boundingBox();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      });
    }

    test('wide layout at 1440 px: nodes are not clipped and the detail sits beside the network', async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await open(page, `${INVESTIGATION}${q}`);
      await expect(network(page)).toHaveAttribute('data-layout', 'wide');
      const clipped = await nodes(page).evaluateAll((els) => els.filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).length);
      expect(clipped).toBe(0);
      const canvas = (await network(page).locator('.network-canvas').boundingBox())!;
      const panel = (await detail(page).boundingBox())!;
      expect(panel.x).toBeGreaterThanOrEqual(canvas.x + canvas.width - 1);
      expect(await scrollWidthOf(page)).toBeLessThanOrEqual(await innerWidthOf(page));
    });
  });
}
