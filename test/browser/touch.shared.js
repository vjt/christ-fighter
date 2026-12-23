import { expect } from '@playwright/test';
import { boot, sb } from './helpers.js';

// The bars of the browser come and go under a thumb that is down: the window changes its size, the saint walks on. A phone that is turned lets go. `finger`: who touches the glass.
export async function theBars(page, finger) {
  await page.setViewportSize({ width: 844, height: 390 }); const { errors } = await boot(page, 'autostart,cpu=off,seed=1,touch');
  const held = () => sb(page, () => window.__sb.held), { center: c, radius: R } = await sb(page, () => window.__sb.layout.stick);
  const walks = async (way) => { await sb(page, () => { window.__sb.state.fighters[0].x = 650; }); await page.waitForFunction((way) => (window.__sb.state.fighters[0].x - 650) * way > 10, way, { timeout: 5000 }); }; // far from both walls
  const size = async (height) => { await page.setViewportSize({ width: 844, height }); await page.waitForFunction((h) => window.__sb.layout.h === h, height); };
  await finger.down(1, c.cx - 0.6 * R, c.cy); await walks(-1);
  for (const height of [340, 390]) { await size(height); await walks(-1); expect(await held(), `${height}`).toBe(1); }
  await finger.move(1, c.cx + 0.6 * R, c.cy); await walks(1); expect(await held()).toBe(2); expect(await sb(page, () => window.__sb.paused)).toBe(false);
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForFunction(() => window.__sb.paused); await size(390); await page.waitForFunction(() => !window.__sb.paused); expect(await held()).toBe(0);
  await finger.up(1, c.cx + 0.6 * R, c.cy); await finger.down(2, c.cx + 0.6 * R, c.cy); await walks(1); await finger.up(2, c.cx + 0.6 * R, c.cy); await page.waitForFunction(() => window.__sb.held === 0); expect(errors).toEqual([]);
}
