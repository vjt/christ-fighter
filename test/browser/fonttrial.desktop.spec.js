import path from 'node:path';
import { test, expect } from '@playwright/test';
import { boot, press, sb, shot } from './helpers.js';

// Pictures only, for the choice of the font: the same pages with each of them, and with that of the device.
for (const name of ['BarlowCondensed', 'SairaCondensed', 'Kanit', 'device']) for (const [w, h] of [[1280, 720], [844, 390]]) test(`font trial ${name} ${w}`, async ({ page }) => {
  await page.route(/barlow-condensed-(\d+)\.woff2$/, (r) => (name === 'device' ? r.abort() : r.fulfill({ path: path.resolve(`test/browser/fonts/${name}-${r.request().url().match(/(\d+)\.woff2/)[1]}.woff2`), contentType: 'font/woff2' })));
  await page.addInitScript(() => { Element.prototype.requestFullscreen = undefined; }); await page.setViewportSize({ width: w, height: h }); await boot(page, 'seed=3,cpu=off'); await page.waitForFunction(() => window.__sb.artReady);
  if (name !== 'device') expect(await page.evaluate(() => document.fonts.check('900 16px Game') && document.fonts.size)).toBe(2);
  const at = async (what) => { await page.waitForTimeout(400); await shot(page, `font-${w}-${what}-${name}`); };
  await at('1title'); await page.locator('[data-main]').click(); await at('2choice'); await page.getByRole('button', { name: 'LA MADONNA SERPENTE' }).click(); await press(page, 'MOSSE'); await at('3card'); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'SFIDA' }).click(); await press(page, 'BOTTE!', 'BOTTE!'); await page.waitForFunction(() => window.__sb.state.phase === 'fight');
  await sb(page, () => { const s = window.__sb.state, [a, b] = s.fighters; a.x = 700; b.x = 780; a.meter = 1000; b.status.poison = 200; b.hp = 400; s.timer = 2500; }); await page.keyboard.press('KeyJ'); await page.waitForTimeout(150); await page.keyboard.press('KeyJ'); await page.waitForTimeout(150); await page.keyboard.press('KeyK'); await page.waitForTimeout(120); await at('4hud');
});
