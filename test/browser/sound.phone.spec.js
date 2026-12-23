import { test, expect } from '@playwright/test';
import { boot, mapHere, sb, shot } from './helpers.js';
import { out } from './sound.shared.js';

// The sounds in a real browser. A Chromium that cannot read AAC is all silent, and the game goes on.
test('SUONO on the smallest phone: in the title and in the pause, and the fight is silent without errors', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 }); const { errors } = await boot(page, 'touch,seed=3,cpu=off');
  const inside = async () => { for (const b of await page.locator('#ui button').all()) { const r = await b.boundingBox(); expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= 568 && r.y + r.height <= 320, `${await b.textContent()}: ${JSON.stringify(r)}`).toBe(true); } };
  const on = page.getByRole('button', { name: 'SUONO: TUTTO' });
  await expect(on).toBeVisible(); await inside(); await shot(page, 'sound-568-title'); await on.tap(); for (const w of ['SOLO EFFETTI', 'MUTO']) await page.getByRole('button', { name: `SUONO: ${w}` }).tap(); await expect(on).toBeVisible();
  await page.waitForFunction(() => window.__sb.sound.state === 'running'); console.log('SOUND chromium', JSON.stringify(await sb(page, () => ({ ...window.__sb.sound, state: window.__sb.sound.state }))));
  await mapHere(page); for (const name of ['TOCCA PER INIZIARE', 'SCALA SANTA', 'AVANTI', 'BOTTE!']) await page.getByRole('button', { name }).tap();
  await page.waitForFunction(() => window.__sb.state.phase === 'fight'); if (await sb(page, () => window.__sb.sound.ready.length > 0)) await expect.poll(() => sb(page, () => window.__sb.sound.music?.piece)).toBe('stable'); // the real one
  await page.keyboard.press('Escape');
  await expect(on).toBeVisible(); await inside(); await shot(page, 'sound-568-pause');
  expect(errors).toEqual([]);
});
test('nothing goes over full scale, and one sound alone is as loud as it was made', async ({ page }) => {
  await boot(page, 'seed=1'); const [a, b, c, d] = [1, 2, 3, 4].map((seed) => ({ seed, db: -2 }));
  const all = await out(page, { quiet: [{ seed: 1, db: -12 }], one: [a], two: [a, b], three: [a, b, c], four: [a, b, c, d] }); console.log('DESK chromium', JSON.stringify(all));
  expect(Math.abs(all.quiet.out - all.quiet.into - 3.8)).toBeLessThan(0.3); expect(Math.max(...all.quiet.held)).toBeLessThan(0.3);
  for (const [name, { out: top }] of Object.entries(all)) expect(top, name).toBeLessThanOrEqual(0);
});
