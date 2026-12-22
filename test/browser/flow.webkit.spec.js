import { test, expect } from '@playwright/test';
import { boot, sb, synthPointer } from './helpers.js';

test('P13 title, select, BOTTE!, a touch attack that connects', async ({ page }) => {
  const { errors } = await boot(page, 'touch,cpu=off,seed=1');
  await page.getByRole('button', { name: 'TOCCA PER INIZIARE' }).click();
  await page.getByRole('button', { name: 'SFIDA' }).click();
  await page.getByRole('button', { name: 'BOTTE!' }).click();
  await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight');
  await sb(page, () => { const [a, b] = window.__sb.state.fighters; a.x = 400; b.x = 480; });
  const { buttons: b } = await sb(page, () => JSON.parse(JSON.stringify(window.__sb.layout)));
  await synthPointer(page, 'pointerdown', 2, b.light.cx, b.light.cy);
  await synthPointer(page, 'pointerup', 2, b.light.cx, b.light.cy);
  await page.waitForFunction(() => window.__sb.log.some((e) => e.type === 'hit' && e.attacker === 0), null, { timeout: 5000 });
  expect(errors).toEqual([]);
});
