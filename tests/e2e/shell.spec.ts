import { expect, test } from '@playwright/test';
import { expectNoAxeViolations } from './helpers/axe';

// Mirrors src/views/viewConfig.ts (kept literal so the spec is independent of production code).
const VIEWS = [
  { label: 'Overview', path: '/' },
  { label: 'Explore', path: '/explore' },
  { label: 'Scenario Lab', path: '/scenario-lab' },
  { label: 'Intelligence Brief', path: '/intelligence-brief' },
];

for (const view of VIEWS) {
  test.describe(`shell on ${view.label} (${view.path})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(view.path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(view.label);
    });

    test('landmarks appear once each and there is one h1', async ({ page }) => {
      await expect(page.locator('header')).toHaveCount(1);
      await expect(page.getByRole('banner')).toHaveCount(1);
      await expect(page.getByRole('navigation')).toHaveCount(1);
      await expect(page.getByRole('main')).toHaveCount(1);
      await expect(page.getByRole('contentinfo')).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    });

    test('skip link is the first focusable element and moves focus to main', async ({ page }) => {
      await page.keyboard.press('Tab');
      const skip = page.getByRole('link', { name: 'Skip to main content' });
      await expect(skip).toBeFocused();
      await page.keyboard.press('Enter');
      // String form: tests/ is type-checked without the DOM lib.
      const inMain = await page.evaluate<boolean>(
        "document.activeElement?.id === 'main-content' || !!document.activeElement?.closest('main#main-content')",
      );
      expect(inMain).toBe(true);
    });

    test('nav marks exactly the current View with aria-current=page', async ({ page }) => {
      const nav = page.getByRole('navigation');
      await expect(nav.locator('[aria-current]')).toHaveCount(1);
      await expect(nav.getByRole('link', { name: view.label, exact: true })).toHaveAttribute('aria-current', 'page');
    });

    test('has no WCAG 2.2 A/AA axe violations', async ({ page }) => {
      await expectNoAxeViolations(page);
    });
  });
}
