import { test } from '@playwright/test';
import { boot } from './helpers.js';
import { same } from './letters.shared.js';

for (const [w, h] of [[568, 320], [844, 390], [932, 430]]) test(`when our letters come nothing moves, ${w}x${h}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await boot(page, 'touch,seed=3'); await same(page, { touch: true });
});
