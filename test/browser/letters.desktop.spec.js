import { test } from '@playwright/test';
import { boot } from './helpers.js';
import { same } from './letters.shared.js';

for (const [w, h] of [[1280, 720], [1920, 1080]]) test(`when our letters come nothing moves, ${w}x${h}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await boot(page, 'seed=3'); await same(page);
});
