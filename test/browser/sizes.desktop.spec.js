import { test } from '@playwright/test';
import { boot } from './helpers.js';
import { sizes } from './sizes.shared.js';

for (const [w, h] of [[568, 320], [844, 390], [1024, 768], [1280, 720], [1920, 1080]]) test(`font trial sizes keys ${w}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await boot(page, 'seed=3'); await sizes(page, `keys ${w}x${h}`);
});
