import { expect, test, type Page } from '@playwright/test';

/**
 * Review-only: captures production-preview screenshots and measures computed visual facts.
 * Output goes to the OS temp folder (never the repo). Run on demand; not part of the normal suite assertions
 * beyond the few hard visual invariants below.
 */
test.describe.configure({ timeout: 120_000 });

const OUT = 'C:\\Users\\User\\AppData\\Local\\Temp\\v2-shots\\';
const WHITE = 'rgb(255, 255, 255)';

const SHOTS = [
  { name: 'overview-1440x900', url: '/', w: 1440, h: 900, full: true },
  { name: 'explore-1440x900', url: '/explore', w: 1440, h: 900, full: false },
  { name: 'scenario-lab-1440x900', url: '/scenario-lab', w: 1440, h: 900, full: true },
  { name: 'scenario-lab-demo-1440x900', url: '/scenario-lab?mode=demo', w: 1440, h: 900, full: true },
  { name: 'explore-demo-1440x900', url: '/explore?mode=demo', w: 1440, h: 900, full: false },
  { name: 'overview-390x844', url: '/', w: 390, h: 844, full: true },
  { name: 'explore-390x844', url: '/explore', w: 390, h: 844, full: false },
  { name: 'scenario-lab-demo-390x844', url: '/scenario-lab?mode=demo', w: 390, h: 844, full: true },
];

async function settle(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  if (url.startsWith('/explore')) {
    await expect(page.locator('[data-map-container]')).toHaveAttribute('data-status', 'ready', { timeout: 40_000 });
    await page.waitForTimeout(2500);
  } else {
    await page.waitForTimeout(800);
  }
}

const MEASURE = `(function () {
  function cs(sel) {
    var el = document.querySelector(sel);
    if (!el) return null;
    var s = getComputedStyle(el);
    return { bg: s.backgroundColor, color: s.color };
  }
  var body = getComputedStyle(document.body);
  var offenders = [];
  var all = document.querySelectorAll('body *');
  for (var i = 0; i < all.length; i++) {
    var el = all[i];
    var r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    var s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none') continue;
    if (s.backgroundColor === 'rgb(255, 255, 255)') {
      offenders.push(el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/).join('.') : ''));
    }
  }
  var cv = document.querySelector('canvas.maplibregl-canvas');
  var box = cv ? cv.getBoundingClientRect() : null;
  var active = document.querySelector('nav [aria-current]');
  var as = active ? getComputedStyle(active) : null;
  return {
    html: cs('html'), body: cs('body'), header: cs('header'), nav: cs('nav'), main: cs('main'), footer: cs('footer'),
    evidence: cs('aside.evidence-panel'),
    bodyFont: body.fontFamily, bodySize: body.fontSize,
    activeNav: active ? { text: (active.textContent || '').trim(), current: active.getAttribute('aria-current'), borderBottom: as.borderBottomWidth + ' ' + as.borderBottomStyle + ' ' + as.borderBottomColor, bg: as.backgroundColor, weight: as.fontWeight, deco: as.textDecorationLine } : null,
    canvas: box ? { w: Math.round(box.width), h: Math.round(box.height) } : null,
    vw: innerWidth, vh: innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    offenders: offenders.slice(0, 20)
  };
})()`;

for (const s of SHOTS) {
  test(`screenshot + measure ${s.name}`, async ({ page }) => {
    await page.setViewportSize({ width: s.w, height: s.h });
    await settle(page, s.url);
    await page.screenshot({ path: OUT + s.name + '.png', fullPage: s.full });
    const m = await page.evaluate<Record<string, unknown>>(MEASURE);
    console.log('MEASURE ' + s.name + ' ' + JSON.stringify(m));
    const mm = m as { html: { bg: string }; body: { bg: string }; scrollWidth: number; vw: number };
    expect(mm.scrollWidth).toBeLessThanOrEqual(mm.vw);
    expect(mm.html.bg).not.toBe(WHITE);
    expect(mm.body.bg).not.toBe(WHITE);
  });
}

test('evidence panel open is not white', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await settle(page, '/explore');
  await page.getByRole('button', { name: 'Open evidence panel' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + 'explore-evidence-1440x900.png' });
  const m = await page.evaluate<Record<string, unknown>>(MEASURE);
  console.log('MEASURE evidence ' + JSON.stringify(m));
  expect((m as { evidence: { bg: string } }).evidence.bg).not.toBe(WHITE);
});

test('find horizontal overflow culprits at 390 (demo scenario lab)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await settle(page, '/scenario-lab?mode=demo');
  const culprits = await page.evaluate<string[]>(`(function () {
    var out = [];
    var all = document.querySelectorAll('body *');
    for (var i = 0; i < all.length; i++) {
      var r = all[i].getBoundingClientRect();
      if (r.width > 0 && r.right > innerWidth + 0.5) out.push(all[i].tagName.toLowerCase() + '.' + String(all[i].getAttribute('class')) + ' right=' + Math.round(r.right));
    }
    return out.slice(0, 15);
  })()`);
  console.log('CULPRITS ' + JSON.stringify(culprits));
});
