import { test, expect } from '@playwright/test';
import { shot } from './helpers.js';
import { theBench, theGameAway } from './bench.shared.js';

test('the measuring page: one touch, and the numbers of a painted fight and of one in 3D', async ({ page }) => {
  test.setTimeout(240_000); const text = await theBench(page);
  expect(text).toMatch(/^leggere il modello: \d[\d,]* ms$/m); expect(text).toMatch(/^due in piedi: \d[\d,]* ms$/m); expect(text).toMatch(/^chip: \w/m);
  expect(text).toMatch(/^primo fotogramma +\d[\d,]* ms +\d[\d,]* ms$/m); expect(text).toMatch(/^immagine: \d+×\d+, 3D \d+×\d+$/m); expect(text).not.toMatch(/^(modello|3D): /m);
  await page.setViewportSize({ width: 390, height: 844 }); await shot(page, 'bench-result');
  await page.evaluate(() => sessionStorage.clear()); await page.reload(); await shot(page, 'bench-first');
});
test('the measuring page when the game does not come: it says so and ends', async ({ page }) => { test.setTimeout(240_000); await theGameAway(page); await page.setViewportSize({ width: 390, height: 844 }); await shot(page, 'bench-away'); });
