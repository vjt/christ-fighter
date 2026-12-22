import { test, expect } from '@playwright/test';
import { boot, sb, shot, touchDriver } from './helpers.js';

test('a lethal hit on Gesu: he rises on the third day', async ({ page }) => {
  await boot(page, 'autostart,cpu=off,seed=1,touch');
  await sb(page, () => {
    const [a, b] = window.__sb.state.fighters; a.x = 400; b.x = 480; b.hp = 5;
  });
  const L = await sb(page, () => JSON.parse(JSON.stringify(window.__sb.layout)));
  await touchDriver(page).tap(L.buttons.light.cx, L.buttons.light.cy);
  await page.waitForFunction(() => window.__sb.state.fighters[1].carisma.rising > 0 && window.__sb.state.fighters[1].carisma.rising <= 60);
  expect(await sb(page, () => window.__sb.state.phase)).toBe('fight');
  await shot(page, 'risorge');
  await page.waitForFunction(() => window.__sb.state.fighters[1].hp === 250, null, { timeout: 10_000 });
});
