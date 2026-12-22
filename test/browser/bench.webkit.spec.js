import { test } from '@playwright/test';
import { shot } from './helpers.js';
import { theBench, theGameAway } from './bench.shared.js';

test('the measuring page in WebKit: one touch, and the numbers of a painted fight', async ({ page }) => {
  test.setTimeout(240_000); await theBench(page);
  await page.setViewportSize({ width: 390, height: 844 }); await shot(page, 'bench-result');
});
test('the measuring page in WebKit when the game does not come: it says so and ends', async ({ page }) => { test.setTimeout(240_000); await theGameAway(page); });
