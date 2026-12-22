import { expect } from '@playwright/test';
import { boot, sb } from './helpers.js';

// The files of the look of a fight (src/render/renderer.js), those that others need first.
export const FILES = ['impact', 'loaves', 'supers', 'words', 'comic', 'director', 'look'];
// The net is away for a moment while the look is asked for: `name` does not come. It is asked for once, by itself and for no other file; and again when the fighters are known,
// and the fight has its look.
export async function theNet(page, name) {
  let n = 0, away = true; await page.route(`**/src/render/${name}.js`, (r) => { n += 1; return away ? r.abort() : r.continue(); });
  await boot(page, 'seed=1,cpu=off,p1=babbo,p2=gesu'); await page.waitForFunction(() => window.__sb.artReady);
  expect(await sb(page, () => window.__sb.look), name).toBe(false); expect(n, name).toBe(1); away = false;
  for (let i = 0; i < 3; i++) await page.keyboard.press('Enter'); await expect(page.locator('.guide')).toBeVisible(); await page.keyboard.press('Enter');
  await expect.poll(() => sb(page, () => window.__sb.look), name).toBe(true); expect(n, name).toBe(2);
}
