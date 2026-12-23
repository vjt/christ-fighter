import { test, expect } from '@playwright/test';
import { boot, sb, touchDriver } from './helpers.js';
import { open, PARTS, theEnd, theNet, thePage, theTracks } from './radio.shared.js';

test('the radio on a phone: all that a row may say', async ({ page }) => { await thePage(page, 'chromium', [[568, 320], [844, 390]], 'seed=1,touch'); });
test('a piece of the radio ends, and the next one comes', async ({ page }) => { await theEnd(page, 'chromium'); });
test('the bonus tracks are read', async ({ page }) => { await theTracks(page, 'chromium'); });
for (const file of PARTS) test(`the radio without ${file}, and then with it`, async ({ page }) => { await theNet(page, file); });
test('a finger moves the list of the radio, plays nothing, and the page stays where it is', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 }); await boot(page, 'seed=1,touch'); await page.waitForFunction(() => window.__sb.artReady); await open(page);
  const { x, y, width, height } = await page.locator('.list').boundingBox(), top = () => page.locator('.list').evaluate((l) => l.scrollTop); await touchDriver(page).swipe(x + width / 2, y + height - 20, x + width / 2, y + 20); await expect.poll(top).toBeGreaterThan(60);
  expect(await page.locator('.tune[aria-pressed="true"]').count()).toBe(0); expect(await sb(page, () => [document.scrollingElement.scrollTop, scrollY, document.getElementById('ui').scrollTop])).toEqual([0, 0, 0]);
});
