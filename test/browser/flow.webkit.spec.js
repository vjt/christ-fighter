import { test, expect } from '@playwright/test';
import { boot, press, sb, synthPointer } from './helpers.js';
import { theLowScreen, theSpaceBar } from './menus.shared.js';

test('a page higher than the screen begins with its first line, and scrolls to the last in WebKit', async ({ page }) => { await theLowScreen(page, 'webkit'); });
test('the space bar presses the button that has the focus, once, from the title to the fight in WebKit', async ({ page }) => { await theSpaceBar(page); });

test('P13 title, select, BOTTE!, a touch attack that connects', async ({ page }) => {
  const { errors } = await boot(page, 'touch,cpu=off,seed=1');
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!');
  await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight');
  await sb(page, () => { const [a, b] = window.__sb.state.fighters; a.x = 400; b.x = 480; });
  const { buttons: b } = await sb(page, () => JSON.parse(JSON.stringify(window.__sb.layout)));
  await synthPointer(page, 'pointerdown', 2, b.light.cx, b.light.cy);
  await synthPointer(page, 'pointerup', 2, b.light.cx, b.light.cy);
  await page.waitForFunction(() => window.__sb.log.some((e) => e.type === 'hit' && e.attacker === 0), null, { timeout: 5000 });
  expect(errors).toEqual([]);
});
