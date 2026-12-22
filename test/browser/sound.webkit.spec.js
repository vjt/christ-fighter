import { test, expect } from '@playwright/test';
import { boot, sb } from './helpers.js';
import { out } from './sound.shared.js';

// The files themselves, where the browser reads them: this one is not the Safari of a phone, and what it does with them is only written in the log.
test('the real sounds, one by one and together, stay under full scale', async ({ page }) => {
  const { errors } = await boot(page, 'seed=1,touch'); const names = await page.evaluate(async () => Object.values((await import(new URL('src/data/sounds.js', location.href.split('#')[0]).href)).SOUNDS).flatMap(Object.keys));
  const heavy = names.find((n) => n.startsWith('hit_heavy')), all = await out(page, { ...Object.fromEntries(names.map((n) => [n, [n]])), 'heavy, light, ko': [heavy, 'hit_light_1', 'ko'], 'heavy, ko': [heavy, 'ko'], 'heavy, breaker': [heavy, 'breaker'], 'heavy, breaker, ko': [heavy, 'breaker', 'ko'] });
  for (const [name, x] of Object.entries(all)) console.log('DESK webkit', name, JSON.stringify(x));
  await page.getByRole('button', { name: 'TOCCA PER INIZIARE' }).tap(); await page.waitForTimeout(1500); console.log('SOUND webkit', JSON.stringify(await sb(page, () => { const { state, ready, late } = window.__sb.sound; return { state, ready: ready.length, late: late.length }; })));
  for (const [name, x] of Object.entries(all)) if (x) expect(x.out, name).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});
