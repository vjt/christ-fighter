import { test, expect } from '@playwright/test';
import { boot, press, sb, shot, touchDriver } from './helpers.js';
// Pictures only, not for main: la Madonna through a move, tick by tick as in a fight, with the old way home of the arms, the new one, and without the twist bones.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const hit = (moveId, actionTick, more = {}) => ({ action: 'attack', moveId, actionTick, ...more });
const WHO = 'madonna', side = (facing) => (facing > 0 ? 'r' : 'l');
const open = async (page, more = '') => { const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); await page.goto(`./trial/#touch,char=${WHO},view=model${more}`); await page.waitForFunction(() => window.__trial?.scene && window.__trial.drawnReady, null, { timeout: 30_000 }); await page.waitForTimeout(1500); return errors; };
// Every tick of the move is drawn: which side of the arm the bone takes hangs on the one before.
const at = (page, what) => page.evaluate(async (what) => { const { state } = window.__trial, f = state.fighters[0]; clearInterval(window.held); const set = () => { Object.assign(f, { moveId: null, moveConnect: null, actionTick: 0, y: 0, vy: 0, facing: 1, crouching: false }, what); state.hitstop = 1000; }; set(); window.held = setInterval(set, 2); for (let i = 0; i < 3; i++) await new Promise((go) => requestAnimationFrame(go)); }, what);
// The part of the page she is in: from `left` to `right` of where she stands, the way she faces, and from `down` under the floor to `up` over it, in units of the stage.
const around = (page, facing, [left, right, down, up]) => page.evaluate(([facing, left, right, down, up]) => {
  const t = window.__trial, v = t.view.model, f = t.state.fighters[0], s = v.scale, x = v.offX + f.x * s, y = v.offY + v.floor * s, x0 = Math.max(0, x + (facing > 0 ? -left : -right) * s), y0 = Math.max(0, y - up * s);
  return { x: x0, y: y0, width: Math.min(window.innerWidth, x + (facing > 0 ? right : left) * s) - x0, height: Math.min(window.innerHeight, y + down * s) - y0 };
}, [facing, left, right, down, up]);
const LARGE = { width: 1400, height: 1000 }, MOVES = { spire: [12, 14, 21, 26, 31, 36], throw: [6, 20, 30], coda: [6, 9, 14], peccato: [4, 13, 30], glory: [60] };
for (const [name, more] of [['old', ',oldhome'], ['new', ',newhome'], ['none', ',notwist']]) for (const facing of [1, -1]) test(`spirelook ${name} ${facing}`, async ({ page }) => {
  test.setTimeout(300_000); await page.setViewportSize(LARGE); const errors = await open(page, more);
  for (const [moveId, ticks] of Object.entries(MOVES)) { await at(page, { action: 'idle', facing }); await page.waitForTimeout(900);
    for (let t = 1; t <= ticks.at(-1); t++) { await at(page, { action: 'attack', moveId, actionTick: t, facing }); if (ticks.includes(t)) { await page.waitForTimeout(300); await shot(page, `look-${WHO}-${moveId}-${t}-${name}-${side(facing)}`, await around(page, facing, [230, 270, 25, 265])); } } }
  expect(errors).toEqual([]);
});
