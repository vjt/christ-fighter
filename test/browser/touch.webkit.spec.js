import { test, expect } from '@playwright/test';
import { boot, sb, synthPointer } from './helpers.js';
import { theBars } from './touch.shared.js';

const HASH = 'autostart,cpu=off,seed=1,touch';

test('P13 a drag walks and a tap attacks', async ({ page }) => {
  const { errors } = await boot(page, HASH);
  const { buttons: b } = await sb(page, () => JSON.parse(JSON.stringify(window.__sb.layout)));
  const x0 = await sb(page, () => window.__sb.state.fighters[0].x);
  await synthPointer(page, 'pointerdown', 1, 100, 250);
  await synthPointer(page, 'pointermove', 1, 150, 250);
  await page.waitForFunction((x) => window.__sb.state.fighters[0].x > x + 10, x0);
  expect(await sb(page, () => window.__sb.held)).toBe(2);
  await synthPointer(page, 'pointerup', 1, 150, 250);
  await page.waitForFunction(() => window.__sb.held === 0);

  await synthPointer(page, 'pointerdown', 2, b.light.cx, b.light.cy);
  await synthPointer(page, 'pointerup', 2, b.light.cx, b.light.cy);
  await page.waitForFunction(() => window.__sb.state.fighters[0].moveId === 'L1');
  expect(errors).toEqual([]);
});

test('the bars of the browser come and go under a thumb, and he walks on in WebKit', async ({ page }) => {
  const does = (type) => (id, x, y) => synthPointer(page, `pointer${type}`, id, x, y);
  await theBars(page, { down: does('down'), move: does('move'), up: does('up') });
});
