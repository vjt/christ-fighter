import { test, expect } from '@playwright/test';
import { boot, shot } from './helpers.js';
import { open, thePage } from './radio.shared.js';
import { RADIO } from '../../src/data/radio.js';
import { T } from '../../src/data/strings.js';

test('the radio on a screen: all that a row may say', async ({ page }) => { await thePage(page, 'desktop', [[1280, 720], [1920, 1080]]); });
test('the radio with the keys: down to the last row, which comes in sight, and round; Enter plays, and stops', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 }); const { errors } = await boot(page, 'seed=1'); await page.waitForFunction(() => window.__sb.artReady); await page.keyboard.press('ArrowDown'); await open(page);
  const rows = page.locator('.tune'), inSight = async (i) => { const l = await page.locator('.list').boundingBox(), b = await rows.nth(i).boundingBox(), fades = 48; return b.y >= l.y + (i ? fades : 0) && b.y + b.height <= l.y + l.height - (i < RADIO.length - 1 ? fades : 0); }; await expect(rows.first()).toBeFocused(); expect(await inSight(RADIO.length - 1)).toBe(false);
  for (let i = 1; i < RADIO.length; i++) { await page.keyboard.press('ArrowDown'); await expect(rows.nth(i)).toBeFocused(); expect(await inSight(i), `row ${i}`).toBe(true); if (i === 9) { await page.waitForTimeout(100); await shot(page, 'radio-light-1920'); } }
  await page.keyboard.press('Enter'); await expect(rows.last()).toHaveAttribute('aria-pressed', 'true'); await expect(rows.last()).toContainText(/0:0[1-9] \/ \d:\d\d/); await shot(page, 'radio-keys-1920'); await page.keyboard.press('Enter'); await expect(rows.last()).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await expect(page.getByRole('button', { name: T.back })).toBeFocused(); await page.keyboard.press('ArrowDown'); await expect(rows.first()).toBeFocused(); expect(await inSight(0)).toBe(true); await page.keyboard.press('Escape'); await expect(page.locator('.radio')).toHaveCount(0); expect(errors).toEqual([]);
});
