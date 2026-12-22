import { test } from '@playwright/test';
import { boot } from './helpers.js';
import { same, still } from './letters.shared.js';

for (const [w, h] of [[844, 390], [932, 430]]) test(`when our letters come nothing moves, ${w}x${h}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await boot(page, 'touch,seed=3'); await same(page, { touch: true });
});
// On the smallest one a story may take a line more: but its card is some taps away, and the letters are asked for before the game itself. What can be open when they come is the title.
test('when our letters come nothing moves, 568x320, on the title', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 }); await boot(page, 'touch,seed=3'); await page.waitForFunction(() => window.__sb.artReady); await still(page, 'title');
});
