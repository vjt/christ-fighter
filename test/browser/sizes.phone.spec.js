import { test } from '@playwright/test';
import { boot } from './helpers.js';
import { sizes } from './sizes.shared.js';

for (const [w, h] of [[568, 320], [667, 375], [844, 390]]) test(`font trial sizes ${w}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await boot(page, 'touch,seed=3'); await sizes(page, `${w}x${h}`, { touch: true });
});
