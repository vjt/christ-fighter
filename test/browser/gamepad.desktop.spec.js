import { test, expect } from '@playwright/test';
import { boot, sb } from './helpers.js';

test('a scripted pad: face button attacks, stick walks', async ({ page }) => {
  await page.addInitScript(() => {
    window.__pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.__pad];
  });
  const { errors } = await boot(page), button = (i, pressed) => page.evaluate(([b, on]) => { window.__pad.buttons[b] = { pressed: on, value: +on }; }, [i, pressed]);
  await button(10, true); await page.waitForTimeout(100); await button(10, false); // the stick of a pad that has never been pressed is not listened to
  const x0 = await sb(page, () => window.__sb.state.fighters[0].x);
  await page.evaluate(() => { window.__pad.axes[0] = 1; });
  await page.waitForFunction((x) => window.__sb.state.fighters[0].x > x + 20, x0);
  await page.evaluate(() => { window.__pad.axes[0] = 0; });
  await page.waitForFunction(() => window.__sb.state.fighters[0].action === 'idle');
  await page.evaluate(() => { window.__pad.buttons[2] = { pressed: true, value: 1 }; });
  await page.waitForFunction(() => window.__sb.log.some((e) => e.type === 'hit') || window.__sb.state.fighters[0].moveId === 'L1', null, { timeout: 5000 });
  await page.evaluate(() => { window.__pad.buttons[2] = { pressed: false, value: 0 }; });
  expect(errors).toEqual([]);
});
