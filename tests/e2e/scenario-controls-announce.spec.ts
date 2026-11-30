import { expect, test, type Page } from '@playwright/test';

/**
 * Task 9.1: rejected control entries reach the shell's single live region. Runs against the
 * test-only fixture server (tests/e2e-fixtures/controls, port 4174), which mounts the real
 * AppShell with ScenarioControls; the production build does not contain it.
 */
const FIXTURE = 'http://localhost:4174/';
// Literals mirror src/config/constants.ts and controlErrorAnnouncement on purpose.
const MAG_LABEL = 'Hypothetical percentage reduction in baseline transit flow';
const DUR_LABEL = 'Hypothetical duration (days)';
const MAG_ERR = `${MAG_LABEL} must be a whole number from 0 to 100.`;
const DUR_ERR = `${DUR_LABEL} must be a whole number from 1 to 365.`;

const liveRegion = (page: Page) => page.locator('[aria-live="polite"]');

test('a rejected magnitude is announced in the existing live region and shown on the field', async ({ page }) => {
  await page.goto(FIXTURE);
  await expect(liveRegion(page)).toHaveCount(1);
  await expect(liveRegion(page)).toHaveText('');

  const field = page.getByLabel(MAG_LABEL);
  await field.fill('abc');

  await expect(liveRegion(page)).toHaveText(MAG_ERR);
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  const describedBy = await field.getAttribute('aria-describedby');
  expect(describedBy).toBeTruthy();
  await expect(page.locator(`[id="${describedBy}"]`)).toHaveText(MAG_ERR);

  const seqOf = () => liveRegion(page).locator('span').getAttribute('data-seq');

  // A consecutive rejection with identical error text is announced again (new keyed node, new seq).
  const first = await seqOf();
  await field.fill('abd');
  await expect.poll(seqOf).not.toBe(first);
  await expect(liveRegion(page)).toHaveText(MAG_ERR);
  await expect(field).toHaveAttribute('aria-invalid', 'true');

  // A valid entry clears the field error and the control's own announcement.
  await field.fill('55');
  await expect(field).not.toHaveAttribute('aria-invalid', /.*/);
  await expect(field).not.toHaveAttribute('aria-describedby', /.*/);
  await expect(page.locator('.control-error')).toHaveCount(0);
  await expect(liveRegion(page)).toHaveText('');

  // The same rejection again is announced again.
  await field.fill('abc');
  await expect(liveRegion(page)).toHaveText(MAG_ERR);
});

test('a valid correction does not clear an unrelated (mode) announcement', async ({ page }) => {
  await page.goto(FIXTURE);
  const field = page.getByLabel(MAG_LABEL);
  await field.fill('abc');
  await expect(liveRegion(page)).toHaveText(MAG_ERR);
  await page.locator('header > button').click(); // mode change announces through the same region
  await expect(liveRegion(page)).not.toHaveText(MAG_ERR);
  const modeText = await liveRegion(page).innerText();
  expect(modeText).not.toBe('');
  await field.fill('55');
  await expect(field).not.toHaveAttribute('aria-invalid', /.*/);
  await expect(liveRegion(page)).toHaveText(modeText);
});
test('a rejected duration is announced in the existing live region and shown on the field', async ({ page }) => {
  await page.goto(FIXTURE);
  const field = page.getByLabel(DUR_LABEL);
  await field.fill('400');

  await expect(liveRegion(page)).toHaveText(DUR_ERR);
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  const describedBy = await field.getAttribute('aria-describedby');
  await expect(page.locator(`[id="${describedBy}"]`)).toHaveText(DUR_ERR);

  await field.fill('30');
  await expect(field).not.toHaveAttribute('aria-invalid', /.*/);
  await expect(page.locator('.control-error')).toHaveCount(0);
});
