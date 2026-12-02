import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations } from './helpers/axe';

/**
 * Task 11.4: MapComponent in a real browser. Runs against the test-only fixture server
 * (tests/e2e-fixtures/map, port 4175); the production build does not contain it. Needs network access to
 * https://tiles.openfreemap.org for the "ready" cases; failure cases block it.
 */
const FIXTURE = 'http://localhost:4175/';
const EMPTY = `${FIXTURE}?fixture=empty`;
const SYNTHETIC = `${FIXTURE}?fixture=synthetic`;
const EVIDENCE = 'docs/evidence';

const TILE_NOTICE = 'The basemap tiles could not be loaded';
const WEBGL_NOTICE = 'WebGL is not available';
const EMPTY_NOTE = 'No verified map features are loaded yet.';
const ILLUSTRATIVE = 'Illustrative route, not live vessel position';

test.describe.configure({ timeout: 90_000 });

const SYNTHETIC_BANNER = 'SYNTHETIC TEST FEATURES — not real corridors, terminals, routes or vessel positions';
const ATTRIBUTION = '.maplibregl-ctrl-attrib';

const host = (page: Page) => page.locator('[data-map-container]');
/** The banner below the map and the label drawn on the lane geometry both carry the illustrative text. */
const note = (page: Page) => page.locator('.map-illustrative');
const laneLabel = (page: Page) => page.locator('.map-lane-label');
const canvas = (page: Page) => page.locator('canvas.maplibregl-canvas');
const attr = (page: Page, name: string) => host(page).getAttribute(name);

async function openReady(page: Page, url = EMPTY): Promise<void> {
  await page.goto(url);
  await expect(host(page)).toHaveAttribute('data-status', 'ready', { timeout: 40_000 });
  await expect(canvas(page)).toHaveCount(1);
}

async function blockTiles(page: Page): Promise<void> {
  await page.route('https://tiles.openfreemap.org/**', (route) => route.abort());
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

const zoomOf = async (page: Page) => Number(await attr(page, 'data-zoom'));
const centerOf = async (page: Page) => (await attr(page, 'data-center')) ?? '';

test.describe('ready state', () => {
  test('renders a canvas, attribution, four toggles, the empty note and the slot', async ({ page }) => {
    await openReady(page);
    await expect(page.locator(ATTRIBUTION)).toContainText('OpenStreetMap');
    await expect(page.locator(ATTRIBUTION)).toContainText('OpenFreeMap');
    await expect(page.locator(ATTRIBUTION)).not.toContainText('Natural Earth');
    await expect(page.getByRole('checkbox')).toHaveCount(4);
    for (const label of ['Transit corridor', 'Coastlines and states', 'Export terminals', 'Illustrative shipping lanes']) {
      await expect(page.getByLabel(label)).toBeChecked();
    }
    await expect(page.getByText(EMPTY_NOTE)).toBeVisible();
    await expect(page.getByTestId('slot')).toBeVisible();
    await expect(page.getByText(ILLUSTRATIVE)).toHaveCount(0);
    await expect(canvas(page)).toHaveAttribute('aria-label', 'Interactive map of the Strait of Hormuz region');
    await expect(page.getByTestId('synthetic-banner')).toHaveCount(0);
  });

  test('zoom buttons use the palette (surface, Ice white icon, Signal blue border and hover)', async ({ page }) => {
    await openReady(page);
    const zoomIn = page.getByRole('button', { name: 'Zoom in' });
    // tests/ is type-checked without the DOM lib, so the browser global is reached through a narrow cast.
    const styleOf = (prop: string) =>
      zoomIn.evaluate(
        (el, p) => (globalThis as unknown as { getComputedStyle(e: unknown): { getPropertyValue(n: string): string } }).getComputedStyle(el).getPropertyValue(p),
        prop,
      );
    const iconFilter = () =>
      zoomIn
        .locator('.maplibregl-ctrl-icon')
        .evaluate((el) => (globalThis as unknown as { getComputedStyle(e: unknown): { filter: string } }).getComputedStyle(el).filter);
    expect(await styleOf('background-color')).toBe('rgb(24, 43, 64)'); // --color-surface #182B40
    expect(await iconFilter()).toContain('invert(1)');
    const group = page.locator('.maplibregl-ctrl-group').first();
    expect(
      await group.evaluate((el) => (globalThis as unknown as { getComputedStyle(e: unknown): { borderTopColor: string } }).getComputedStyle(el).borderTopColor),
    ).toBe('rgb(120, 159, 190)'); // --color-interactive
    expect(Number.parseFloat(await styleOf('width'))).toBeGreaterThanOrEqual(24);
    await zoomIn.hover();
    await expect.poll(() => styleOf('background-color')).toBe('rgb(120, 159, 190)');
    expect(await iconFilter()).toBe('none');
  });

  test('zoom buttons are at least 44 px under a coarse pointer', async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    try {
      await openReady(page);
      for (const name of ['Zoom in', 'Zoom out']) {
        const box = (await page.getByRole('button', { name }).boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
    } finally {
      await context.close();
    }
  });

  test('zoom buttons and +/- keys change zoom, clamped to 5..12', async ({ page }) => {
    await openReady(page);
    const start = await zoomOf(page);
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect.poll(() => zoomOf(page)).toBeGreaterThan(start);
    await page.getByRole('button', { name: 'Zoom out' }).click();
    await expect.poll(() => zoomOf(page)).toBeCloseTo(start, 1);

    await canvas(page).focus();
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press('Equal');
      await page.waitForTimeout(350);
    }
    await expect.poll(() => zoomOf(page)).toBe(12);
    await page.keyboard.press('Equal');
    await page.waitForTimeout(500);
    expect(await zoomOf(page)).toBe(12);

    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('Minus');
      await page.waitForTimeout(350);
    }
    await expect.poll(() => zoomOf(page)).toBe(5);
    await page.keyboard.press('Minus');
    await page.waitForTimeout(500);
    expect(await zoomOf(page)).toBe(5);
  });

  test('arrow keys pan and Reset view restores the initial camera', async ({ page }) => {
    await openReady(page);
    const initialCenter = await centerOf(page);
    const initialZoom = await zoomOf(page);
    await canvas(page).focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => centerOf(page)).not.toBe(initialCenter);
    await page.keyboard.press('Equal');
    await expect.poll(() => zoomOf(page)).toBeGreaterThan(initialZoom);
    await page.getByRole('button', { name: 'Reset view' }).click();
    await expect.poll(() => centerOf(page)).toBe(initialCenter);
    await expect.poll(() => zoomOf(page)).toBeCloseTo(initialZoom, 2);
  });

  test('the canvas is one Tab stop; zoom buttons and attribution links are separately reachable; Escape leaves', async ({ page }) => {
    await openReady(page);
    // Describes the focused element: tag, accessible name (aria-label, title or text) and focus-ring width.
    const describeActive = () =>
      // String form: tests/ is type-checked without the DOM lib.
      page.evaluate<string>(`(function () {
        var el = document.activeElement;
        var name = el.getAttribute('aria-label') || el.getAttribute('title') || (el.textContent || '').trim();
        var cs = getComputedStyle(el);
        return el.tagName + '|' + name + '|' + (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 ? 'ring' : 'no-ring');
      })()`);
    const seen: string[] = [];
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      seen.push(await describeActive());
      if (seen[seen.length - 1].startsWith('BUTTON|Reset view')) break;
    }
    console.log('Tab order: ' + seen.join(' -> '));
    expect(seen[0].startsWith('CANVAS|')).toBe(true);
    expect(seen.filter((s) => s.startsWith('CANVAS|'))).toHaveLength(1);
    expect(seen[1]).toBe('BUTTON|Zoom in|ring');
    expect(seen[2]).toBe('BUTTON|Zoom out|ring');
    const links = seen.filter((s) => s.startsWith('A|'));
    expect(links.length).toBeGreaterThanOrEqual(2);
    for (const s of seen) {
      expect(s.endsWith('|ring')).toBe(true);
      expect(s.split('|')[1]).not.toBe('');
    }
    expect(seen[seen.length - 1]).toBe('BUTTON|Reset view|ring');

    // Zoom buttons are operable from the keyboard.
    const start = await zoomOf(page);
    await page.keyboard.press('Shift+Tab');
    for (let i = 0; i < links.length; i++) await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('button', { name: 'Zoom out' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('button', { name: 'Zoom in' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(() => zoomOf(page)).toBeGreaterThan(start);

    await canvas(page).focus();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Reset view' })).toBeFocused();
  });

  test('layer toggles work from the keyboard', async ({ page }) => {
    await openReady(page, SYNTHETIC);
    await expect(note(page)).toBeVisible();
    await expect(laneLabel(page)).toBeVisible();
    await page.getByLabel('Illustrative shipping lanes').focus();
    await page.keyboard.press('Space');
    await expect(page.getByLabel('Illustrative shipping lanes')).not.toBeChecked();
    await expect(note(page)).toHaveCount(0);
    await expect(laneLabel(page)).toHaveCount(0);
    await page.keyboard.press('Space');
    await expect(note(page)).toBeVisible();
    await expect(laneLabel(page)).toBeVisible();
    await expect(page.getByText(EMPTY_NOTE)).toHaveCount(0);
  });

  test('the illustrative label sits on the lane geometry, is decorative, and the banner stays', async ({ page }) => {
    await openReady(page, SYNTHETIC);
    await expect(laneLabel(page)).toHaveCount(1);
    await expect(laneLabel(page)).toHaveText(ILLUSTRATIVE);
    await expect(laneLabel(page)).toHaveAttribute('aria-hidden', 'true');
    await expect(laneLabel(page)).not.toHaveAttribute('tabindex', /.*/);
    await expect(note(page)).toHaveText(ILLUSTRATIVE);
    // Pointer events pass through it to the map beneath.
    await expect(laneLabel(page)).toHaveCSS('pointer-events', 'none');
    // The label is inside the map container and within its box (readable, not clipped away).
    const box = (await host(page).boundingBox())!;
    const label = (await laneLabel(page).boundingBox())!;
    expect(label.x).toBeGreaterThanOrEqual(box.x);
    expect(label.x + label.width).toBeLessThanOrEqual(box.x + box.width);
    expect(label.y).toBeGreaterThanOrEqual(box.y);
    expect(label.y + label.height).toBeLessThanOrEqual(box.y + box.height);
    // Still shown at the zoom limits.
    await canvas(page).focus();
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Equal');
      await page.waitForTimeout(350);
    }
    await expect(laneLabel(page)).toBeVisible();
    await page.getByRole('button', { name: 'Reset view' }).click();
    await expect(laneLabel(page)).toBeVisible();
  });

  test('fixture=synthetic shows the prominent synthetic banner with an Alert border', async ({ page }) => {
    await openReady(page, SYNTHETIC);
    await expect(page.getByTestId('synthetic-banner')).toHaveText(SYNTHETIC_BANNER);
    await expect(page.getByTestId('synthetic-banner')).toBeVisible();
    await expect(page.getByTestId('synthetic-banner')).toHaveCSS('border-top-color', 'rgb(210, 140, 134)'); // --color-alert
  });

  test('clicking a synthetic feature selects it', async ({ page }) => {
    await openReady(page, SYNTHETIC);
    await page.waitForTimeout(1500);
    const box = (await host(page).boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByTestId('selected')).toHaveText('Test corridor (synthetic test feature)');
    mkdirSync(process.env.TEMP ?? '.', { recursive: true });
    await page.screenshot({ path: `${process.env.TEMP}/map-synthetic-fixture.png` });
    await page.mouse.click(box.x + 40, box.y + box.height - 40);
    await expect(page.getByTestId('selected')).toHaveText('Nothing selected');
  });

  test('only the same origin and tiles.openfreemap.org are contacted', async ({ page }) => {
    const origins = new Set<string>();
    page.on('request', (req) => {
      const url = new URL(req.url());
      if (url.protocol === 'http:' || url.protocol === 'https:') origins.add(url.origin);
    });
    await openReady(page);
    await page.waitForTimeout(1500);
    expect([...origins].filter((o) => o !== 'http://localhost:4175' && o !== 'https://tiles.openfreemap.org')).toEqual([]);
  });

  test('has no axe violations (WCAG 2.2 A/AA)', async ({ page }) => {
    await openReady(page, SYNTHETIC);
    await expectNoAxeViolations(page);
  });

  test('320 px wide: no horizontal page scroll', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await openReady(page);
    const overflow = await page.evaluate<number>('document.documentElement.scrollWidth - document.documentElement.clientWidth');
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('screenshots: desktop and mobile', async ({ page }) => {
    mkdirSync(EVIDENCE, { recursive: true });
    await page.setViewportSize({ width: 1280, height: 800 });
    await openReady(page);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${EVIDENCE}/map-desktop-1280x800.png` });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${EVIDENCE}/map-mobile-390x844.png` });
    // Synthetic features (banner, lane label, lane and corridor colours) on the hosted basemap.
    await page.setViewportSize({ width: 1280, height: 800 });
    await openReady(page, SYNTHETIC);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${EVIDENCE}/map-synthetic-ready-desktop.png` });
  });
});

test.describe('failure states', () => {
  test('blocked basemap tiles: notice, bundled land, curated layers, slot, no axe violations', async ({ page }) => {
    await blockTiles(page);
    const landRequest = page.waitForRequest((r) => r.url().endsWith('/basemap/natural-earth-hormuz-land.geojson'));
    await page.goto(SYNTHETIC);
    await expect(host(page)).toHaveAttribute('data-status', 'tile-error', { timeout: 30_000 });
    await expect(page.getByText(TILE_NOTICE)).toBeVisible();
    await expect(page.getByTestId('slot')).toBeVisible();
    await expect(canvas(page)).toHaveCount(1);
    await landRequest;
    await page.waitForTimeout(1500);
    // Attribution follows what is rendered: Natural Earth land, not the hosted OpenFreeMap data.
    const attribution = page.locator(ATTRIBUTION);
    await expect(attribution).toContainText('Made with Natural Earth');
    await expect(attribution).not.toContainText('OpenFreeMap');
    await expect(attribution).not.toContainText('OpenMapTiles');
    await expect(attribution).not.toContainText('OpenStreetMap');
    await expect(attribution.getByRole('link', { name: 'Natural Earth' })).toHaveAttribute('href', 'https://www.naturalearthdata.com/');
    await attribution.getByRole('link', { name: 'Natural Earth' }).focus();
    await expect(attribution.getByRole('link', { name: 'Natural Earth' })).toBeFocused();
    // The lane label and synthetic banner appear in the fallback style too.
    await expect(laneLabel(page)).toBeVisible();
    await expect(page.getByTestId('synthetic-banner')).toHaveText(SYNTHETIC_BANNER);
    await expect(note(page)).toBeVisible();
    mkdirSync(EVIDENCE, { recursive: true });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${EVIDENCE}/map-tile-failure.png` });
    await expectNoAxeViolations(page);
  });

  test('WebGL unavailable: notice, no canvas, slot, no axe violations', async ({ page }) => {
    await disableWebGL(page);
    await page.goto(EMPTY);
    await expect(host(page)).toHaveAttribute('data-status', 'webgl-unavailable');
    await expect(page.getByText(WEBGL_NOTICE)).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(page.getByTestId('slot')).toBeVisible();
    mkdirSync(EVIDENCE, { recursive: true });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({ path: `${EVIDENCE}/map-webgl-unavailable.png` });
    await expectNoAxeViolations(page);
  });
});
