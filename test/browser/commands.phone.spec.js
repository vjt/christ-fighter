import { test, expect } from '@playwright/test';
import { boot, sb, shot, touchDriver } from './helpers.js';
import { readable } from './commands.shared.js';

const TITLE = { name: 'TOCCA PER INIZIARE' };
for (const [w, h] of [[932, 430], [568, 320]]) {
  test(`COMANDI by touch on ${w}x${h}: from the title and from the pause, closed by a tap anywhere`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    const { errors } = await boot(page, 'touch,seed=3,cpu=off'), td = touchDriver(page);
    for (const b of await page.locator('#ui button').all()) { const r = await b.boundingBox(); expect(r.x >= 0 && r.x + r.width <= w && r.y + r.height <= h, JSON.stringify(r)).toBe(true); }
    await shot(page, `commands-${w}-title`);
    await page.getByRole('button', { name: 'COMANDI' }).click();
    await expect(page.getByText('striscia il dito nella metà destra')).toBeVisible(); await readable(page, `commands-${w}`);
    await td.tap(12, 12);
    await expect(page.getByRole('button', TITLE)).toBeVisible();
    await page.getByRole('button', TITLE).click(); await page.getByRole('button', { name: 'SCALA SANTA' }).click();
    await page.waitForFunction(() => window.__sb.state.phase === 'fight');
    const q = await sb(page, () => window.__sb.layout.pause); await td.tap(q.x + 22, q.y + 22);
    await expect(page.getByRole('button', { name: 'RIPRENDI' })).toBeVisible(); await shot(page, `commands-${w}-pause`);
    const t = await sb(page, () => window.__sb.state.tick);
    await page.getByRole('button', { name: 'COMANDI' }).click(); await readable(page, `commands-${w}-from-pause`);
    await td.tap(w - 12, h - 12);
    await expect(page.getByRole('button', { name: 'RIPRENDI' })).toBeVisible();
    expect(await sb(page, () => [window.__sb.paused, window.__sb.state.tick])).toEqual([true, t]);
    expect(errors).toEqual([]);
  });
}
