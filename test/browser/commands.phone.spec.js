import { test, expect } from '@playwright/test';
import { boot, mapHere, sb, shot, touchDriver } from './helpers.js';
import { readable } from './commands.shared.js';
import { VIEWPORTS } from '../../src/input/touch-layout.js';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';

const TITLE = { name: 'TOCCA PER INIZIARE' };
for (const [w, h] of [[932, 430], [568, 320]]) {
  test(`the first screen and COMANDI by touch on ${w}x${h}, closed by a tap anywhere`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    const { errors } = await boot(page, 'touch,seed=3,cpu=off'), td = touchDriver(page), open = page.locator('.guide.touch');
    for (const b of await page.locator('#ui button').all()) { const r = await b.boundingBox(); expect(r.x >= 0 && r.x + r.width <= w && r.y + r.height <= h, JSON.stringify(r)).toBe(true); }
    await shot(page, `commands-${w}-title`); await page.getByRole('button', { name: 'COMANDI' }).click(); await expect(open).toBeVisible(); await readable(page, `commands-${w}`);
    await td.tap(12, 12); await expect(page.getByRole('button', TITLE)).toBeVisible();
    await mapHere(page); await page.getByRole('button', TITLE).tap(); await page.getByRole('button', { name: 'SCALA SANTA' }).tap(); await page.getByRole('button', { name: 'AVANTI' }).tap();
    await expect(open).toBeVisible(); await page.waitForTimeout(300); await readable(page, `guide-touch-${w}`); expect(await sb(page, () => window.__sb.state.tick)).toBe(0);
    const { quick } = await sb(page, () => window.__sb.layout.buttons); await td.tap(quick.cx, quick.cy); await page.waitForFunction(() => window.__sb.state.phase === 'fight'); // where the throw is: he tries it, and it goes on
    const q = await sb(page, () => window.__sb.layout.pause); await td.tap(q.x + 22, q.y + 22);
    await expect(page.getByRole('button', { name: 'RIPRENDI' })).toBeVisible(); await shot(page, `commands-${w}-pause`);
    const t = await sb(page, () => window.__sb.state.tick);
    await page.getByRole('button', { name: 'COMANDI' }).tap(); await readable(page, `commands-${w}-from-pause`);
    await td.tap(w - 12, h - 12); await expect(page.getByRole('button', { name: 'RIPRENDI' })).toBeVisible();
    await page.getByRole('button', { name: 'MOSSE' }).tap(); await expect(page.locator('.moves')).toBeVisible(); await page.getByRole('button', { name: 'INDIETRO' }).tap();
    expect(await sb(page, () => [window.__sb.paused, window.__sb.state.tick])).toEqual([true, t]); expect(errors).toEqual([]);
  });
}
test('the words on the glass, on every screen', async ({ page }) => {
  await boot(page, 'touch,seed=3,cpu=off');
  for (const { w, h } of VIEWPORTS) { await page.setViewportSize({ width: w, height: h }); await page.getByRole('button', { name: 'COMANDI' }).tap(); await expect(page.locator('.guide.touch')).toBeVisible(); await readable(page, `guide-touch-${w}x${h}`);
    await page.getByRole('button', { name: 'REGOLE' }).tap(); await expect(page.locator('.rules')).toBeVisible(); await readable(page, `rules-touch-${w}x${h}`, { broken: 5 }); await page.getByRole('button', { name: 'INDIETRO' }).tap(); await expect(page.locator('.guide.touch')).toBeVisible(); await page.getByRole('button', { name: 'INDIETRO' }).tap(); }
});
for (const id of ROSTER_ORDER) test(`before the fight the arrows have the names of the specials of ${id}, and no word is on another`, async ({ page }) => {
  await page.addInitScript(() => { Element.prototype.requestFullscreen = undefined; }); // a full screen window cannot change its size
  const { errors } = await boot(page, `touch,seed=3,cpu=off,p1=${id}`); await mapHere(page); await page.getByRole('button', TITLE).tap(); await page.getByRole('button', { name: 'SCALA SANTA' }).tap(); await page.getByRole('button', { name: 'AVANTI' }).tap(); await expect(page.locator('.guide.touch')).toBeVisible();
  for (const { w, h } of VIEWPORTS) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(200); await readable(page, `swipe-${id}-${w}x${h}`); }
  expect(errors).toEqual([]);
});
for (const [w, h] of [[568, 320], [844, 390]]) test(`the cards of them all on ${w}x${h}: who he is, and one tap farther his moves`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); const { errors } = await boot(page, 'touch,seed=3'); await page.waitForFunction(() => window.__sb.artReady); await page.getByRole('button', TITLE).tap();
  for (const { name } of ROSTER_ORDER.map((id) => T.chars[id])) {
    const tag = name.split(/[ ’]/).at(-1), turn = (n) => page.locator('.about').getByRole('button', { name: n, exact: true }).tap();
    await page.getByRole('button', { name, exact: true }).tap(); if (name === 'BABBO NATALE') { await page.waitForTimeout(300); await shot(page, `select-with-card-${w}`); }
    await page.getByRole('button', { name: 'MOSSE', exact: true }).tap(); await expect(page.locator('.told')).toBeVisible(); await expect(page.locator('.moves')).toBeHidden(); await page.waitForTimeout(200); await readable(page, `card-${w}-${tag}-who`);
    await turn('MOSSE'); await expect(page.locator('.moves')).toBeVisible(); await expect(page.locator('.told')).toBeHidden(); await readable(page, `card-${w}-${tag}-moves`, { broken: process.env.WIDE ? 3 : 2 }); // the combo, and a fatality that is only for one opponent; with a wide font the throw too
    await turn('INDIETRO');
  }
  expect(errors).toEqual([]);
});
