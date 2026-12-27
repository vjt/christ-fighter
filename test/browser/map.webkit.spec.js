import { test } from '@playwright/test';
import { calm, goesOn, road, row, turned } from './map.shared.js';

for (const [w, h] of [[568, 320], [844, 390]]) test(`map: the row of the places, ${w}x${h}, in WebKit`, async ({ page }) => { await row(page, w, h, (by) => page.evaluate((n) => document.querySelector('.choice').scrollBy({ left: -n, behavior: 'smooth' }), by)); });
for (const [w, h] of [[568, 320], [844, 390], [1024, 768]]) test(`map: the Scala Santa of babbo, ${w}x${h}, in WebKit`, async ({ page }) => { test.setTimeout(120_000); await road(page, 'babbo', w, h); });
test('map: the road goes on by itself, two seconds after the camera stands, and at once at a touch, in WebKit', async ({ page }) => { await goesOn(page); });
test('map: who wants less motion sees the end at once, and nothing blinks, in WebKit', async ({ page }) => { await calm(page); });
test('map: a phone that is upright: the camera sets out when it is turned, in WebKit', async ({ page }) => { await turned(page); });
