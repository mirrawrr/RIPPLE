import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations } from './helpers/axe';

/**
 * Task 11.5: the Explore View in the production preview (port 4173). The curated dataset holds no map
 * features yet, so these tests assert the honest empty state, the real basemap and its failure modes.
 * Needs network access to https://tiles.openfreemap.org for the "ready" cases; failure cases block it.
 */
test.describe.configure({ timeout: 90_000 });

const ORIGIN = 'http://localhost:4173';
const TILE_NOTICE = 'The basemap tiles could not be loaded';
const WEBGL_NOTICE = 'WebGL is not available';
const EMPTY_NOTE = 'No verified map features are loaded yet.';
const NO_SELECTION = 'Select a map feature to see its details.';
const COVERAGE = 'The case-study region shown is the Strait of Hormuz. RIPPLE does not yet hold verified global feature data.';
const ATTRIBUTION = '.maplibregl-ctrl-attrib';

const host = (page: Page) => page.locator('[data-map-container]');
const canvas = (page: Page) => page.locator('canvas.maplibregl-canvas');
const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const textAlternative = (page: Page) => page.getByRole('region', { name: 'Map features as a list' });

async function openReady(page: Page, url = '/explore'): Promise<void> {
  await page.goto(url);
  await expect(h1(page)).toHaveText('Explore');
  await expect(host(page)).toHaveAttribute('data-status', 'ready', { timeout: 40_000 });
  await expect(canvas(page)).toHaveCount(1);
}

async function disableWebGL(page: Page): Promise<void> {
  // String form: tests/ is type-checked without the DOM lib.
  await page.addInitScript(`(function () {
    var original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
      return original.apply(this, arguments);
    };
  })();`);
}

test.describe('ready state', () => {
  for (const url of ['/explore', '/explore?mode=demo']) {
    test(`${url}: map canvas, attribution, toggles, reset, empty card, text alternative and coverage note`, async ({ page }) => {
      await openReady(page, url);
      await expect(page.locator(ATTRIBUTION)).toContainText('OpenStreetMap');
      await expect(page.getByRole('checkbox')).toHaveCount(4);
      await expect(page.getByRole('button', { name: 'Reset view' })).toBeVisible();
      await expect(page.getByText(EMPTY_NOTE).first()).toBeVisible();
      await expect(page.getByText(NO_SELECTION)).toBeVisible();
      await expect(page.getByText(COVERAGE)).toBeVisible();
      // The text alternative is in the document for assistive technology, and visually hidden while the map renders.
      await expect(textAlternative(page)).toHaveCount(1);
      // Visually hidden (sr-only pattern), not display:none: Playwright's toBeHidden treats clipped 1px elements as visible.
      await expect(textAlternative(page)).toHaveClass(/map-text-alternative-hidden/);
      const box = await textAlternative(page).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeLessThanOrEqual(1);
      expect(box!.height).toBeLessThanOrEqual(1);
      await expect(page.getByRole('button', { name: 'Open evidence panel' })).toBeVisible();
      // No demo value reaches the map or the card (Req 22.16).
      await expect(page.locator('.explore-view')).not.toContainText('demo oil units');
      await expect(page.locator('.explore-view .demo-marker')).toHaveCount(0);
    });
  }

  test('the map is the visual centrepiece and the detail card sits beside it from 1024 px', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openReady(page);
    const map = (await host(page).boundingBox())!;
    const card = (await page.locator('.feature-detail-card').boundingBox())!;
    expect(map.width).toBeGreaterThan(card.width);
    expect(card.x).toBeGreaterThanOrEqual(map.x + map.width - 1);
    await page.setViewportSize({ width: 390, height: 844 });
    const narrowMap = (await host(page).boundingBox())!;
    const narrowCard = (await page.locator('.feature-detail-card').boundingBox())!;
    expect(narrowCard.y).toBeGreaterThanOrEqual(narrowMap.y + narrowMap.height - 1);
  });

  test('reload and direct load work', async ({ page }) => {
    await openReady(page);
    await page.reload();
    await expect(h1(page)).toHaveText('Explore');
    await expect(host(page)).toHaveAttribute('data-status', 'ready', { timeout: 40_000 });
  });

  test('keyboard: Tab reaches the map canvas once, then the map controls and the layer toggles', async ({ page }) => {
    await openReady(page);
    const describeActive = () =>
      page.evaluate<string>(`(function () {
        var el = document.activeElement;
        var label = el.labels && el.labels[0] ? el.labels[0].textContent.trim() : '';
        var name = el.getAttribute('aria-label') || el.getAttribute('title') || label || (el.textContent || '').trim();
        return el.tagName + '|' + name;
      })()`);
    const seen: string[] = [];
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      seen.push(await describeActive());
      if (seen[seen.length - 1].startsWith('INPUT|Illustrative shipping lanes')) break;
    }
    expect(seen.filter((s) => s.startsWith('CANVAS|'))).toHaveLength(1);
    for (const expected of ['BUTTON|Zoom in', 'BUTTON|Zoom out', 'BUTTON|Reset view']) expect(seen).toContain(expected);
    expect(seen.filter((s) => s.startsWith('INPUT|'))).toHaveLength(4);
  });

  test('has no axe violations (WCAG 2.2 A/AA) in Historical and demo mode', async ({ page }) => {
    await openReady(page);
    await expectNoAxeViolations(page);
    await openReady(page, '/explore?mode=demo');
    await expectNoAxeViolations(page);
  });

  test('320 px wide: no horizontal page scroll', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await openReady(page);
    const overflow = await page.evaluate<number>('document.documentElement.scrollWidth - document.documentElement.clientWidth');
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('only the same origin and tiles.openfreemap.org are contacted', async ({ page }) => {
    const origins = new Set<string>();
    page.on('request', (req) => {
      const url = new URL(req.url());
      if (url.protocol === 'http:' || url.protocol === 'https:') origins.add(url.origin);
    });
    await openReady(page);
    await page.waitForTimeout(1500);
    expect([...origins].filter((o) => o !== ORIGIN && o !== 'https://tiles.openfreemap.org')).toEqual([]);
  });
});

test.describe('failure states', () => {
  test('blocked tiles: notice, Natural Earth attribution, the rest of the page works', async ({ page }) => {
    await page.route('https://tiles.openfreemap.org/**', (route) => route.abort());
    await page.goto('/explore');
    await expect(host(page)).toHaveAttribute('data-status', 'tile-error', { timeout: 30_000 });
    await expect(page.getByText(TILE_NOTICE)).toBeVisible();
    await expect(canvas(page)).toHaveCount(1);
    await expect(page.locator(ATTRIBUTION)).toContainText('Made with Natural Earth');
    await expect(page.locator(ATTRIBUTION)).not.toContainText('OpenStreetMap');
    await expect(page.getByText(COVERAGE)).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('WebGL unavailable: notice and a visible text alternative, no canvas', async ({ page }) => {
    await disableWebGL(page);
    await page.goto('/explore');
    await expect(host(page)).toHaveAttribute('data-status', 'webgl-unavailable');
    await expect(page.getByText(WEBGL_NOTICE)).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(textAlternative(page)).toBeVisible();
    await expect(textAlternative(page)).toContainText(EMPTY_NOTE);
    await expect(page.getByText(COVERAGE)).toBeVisible();
    await expectNoAxeViolations(page);
  });
});

test('controls in the real app: zoom, arrow pan, Reset view and layer toggles', async ({ page }) => {
  await openReady(page);
  const zoomOf = async () => Number(await host(page).getAttribute('data-zoom'));
  const centerOf = async () => (await host(page).getAttribute('data-center')) ?? '';
  const startZoom = await zoomOf();
  const startCenter = await centerOf();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect.poll(zoomOf).toBeGreaterThan(startZoom);
  await page.getByRole('button', { name: 'Zoom out' }).click();
  await expect.poll(zoomOf).toBeCloseTo(startZoom, 1);
  await canvas(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(centerOf).not.toBe(startCenter);
  await page.getByRole('button', { name: 'Reset view' }).click();
  await expect.poll(centerOf).toBe(startCenter);
  await expect.poll(zoomOf).toBeCloseTo(startZoom, 2);
  const first = page.getByRole('checkbox').first();
  await expect(first).toBeChecked();
  await first.uncheck();
  await expect(first).not.toBeChecked();
  await first.check();
  await expect(first).toBeChecked();
});
