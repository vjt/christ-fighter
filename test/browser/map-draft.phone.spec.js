import { test } from '@playwright/test';
import { shot } from './helpers.js';
test.use({ deviceScaleFactor: 1 });
for (const [how, width, height] of [['ladder', 844, 390], ['duel', 1920, 1080], ['duel', 844, 390], ['ladder', 1920, 1080]]) test(`map draft, ${how} ${width}`, async ({ page }) => {
  page.on('pageerror', (e) => console.log('ERR', String(e))); page.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text()); });
  await page.setViewportSize({ width, height }); await page.goto(`./trial/map-draft.html?${how}`); await page.waitForFunction(() => document.body.dataset.ready, null, { timeout: 20_000 }).catch(() => console.log('ERR not ready')); await page.waitForTimeout(300); await shot(page, `map-${how}-${width}`);
});
