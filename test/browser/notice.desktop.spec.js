import { test, expect } from '@playwright/test';
import { sb, shot } from './helpers.js';
import { noticeTests } from './notice.shared.js';

noticeTests({ name: 'desktop', touch: false, sizes: [[1280, 720], [1024, 600], [1920, 1080]] });

test.describe('without a finger', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  const yes = (page) => page.getByRole('button', { name: 'ACCETTO', exact: true }), no = (page) => page.getByRole('button', { name: 'NO GRAZIE', exact: true });
  const ring = (button) => button.evaluate((b) => { const s = getComputedStyle(b); return [s.outlineStyle, s.outlineColor]; }), YELLOW = ['solid', 'rgb(255, 213, 74)'];

  test('the notice by the keyboard: the light on ACCETTO, then on the other, no key gets under it, and INVIO goes on to the title and no farther', async ({ page }) => {
    await page.goto('./#seed=1'); await page.waitForFunction(() => window.__sb?.artReady); await expect(yes(page)).toBeFocused(); await page.keyboard.press('Escape'); await page.keyboard.press('KeyJ');
    await page.keyboard.press('ArrowRight'); await expect(no(page)).toBeFocused(); expect(await ring(no(page))).toEqual(YELLOW); await shot(page, 'notice-keys');
    for (let i = 0; i < 3; i++) { await page.keyboard.press('Tab'); expect(await sb(page, () => document.activeElement === document.body || !!document.activeElement.closest('#notice')), 'never on what is under it').toBe(true); }
    await yes(page).focus(); await page.keyboard.press('Enter'); await expect(page.locator('#notice')).toHaveCount(0); expect(await sb(page, () => window.__sb.screen)).toBe('title');
    await expect(page.getByRole('button', { name: 'PREMI UN TASTO' })).toBeFocused();
  });
  test('the notice by the pad alone', async ({ page }) => {
    await page.addInitScript(() => { window.__pads = [{ id: 'Xbox', axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }]; navigator.getGamepads = () => window.__pads; });
    await page.goto('./#seed=1'); await page.waitForFunction(() => window.__sb?.artReady);
    const tap = (i) => sb(page, async (b) => { for (const pressed of [true, false]) { window.__pads[0].buttons[b] = { pressed, value: +pressed }; for (let k = 0; k < 3; k++) await new Promise(requestAnimationFrame); } }, i), [A, B, LEFT, RIGHT] = [0, 1, 14, 15];
    await tap(B); await expect(yes(page)).toBeFocused(); expect(await ring(yes(page))).toEqual(YELLOW); await tap(RIGHT); await expect(no(page)).toBeFocused(); expect(await ring(no(page))).toEqual(YELLOW); await shot(page, 'notice-pad');
    await tap(LEFT); await tap(A); await expect(page.locator('#notice')).toHaveCount(0); expect(await sb(page, () => window.__sb.screen)).toBe('title'); await tap(A); await page.waitForFunction(() => window.__sb.screen !== 'title');
  });
});
