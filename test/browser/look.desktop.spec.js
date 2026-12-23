import { test, expect } from '@playwright/test';
import { shot } from './helpers.js';
// Pictures only, not for main: San Giuseppe in 3D in the trial page, in what he does, both ways. Made as the pictures of the ox are (branch bue3d-look).
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const hit = (moveId, actionTick, more = {}) => ({ action: 'attack', moveId, actionTick, ...more });
const LOOKS = { idle: { action: 'idle' }, walk: { action: 'walkF' }, block: { action: 'blockstun', stun: 60 }, crouch: { action: 'crouch' }, jab: hit('L1', 9), kick: hit('K1', 9), kickH: hit('K2', 17), bash: hit('H', 16), super: hit('bottega', 15) };
const WHO = 'giuseppe', side = (facing) => (facing > 0 ? 'r' : 'l');
const open = async (page, who) => { const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); await page.goto(`./trial/#touch,char=${who},view=model`); await page.waitForFunction(() => window.__trial?.scene && window.__trial.drawnReady, null, { timeout: 30_000 }); await page.waitForTimeout(1500); return errors; };
async function hold(page, what) {
  await page.evaluate((what) => { const { state } = window.__trial; clearInterval(window.held); const set = () => { Object.assign(state.fighters[0], { moveId: null, moveConnect: null, actionTick: 0, y: 0, vy: 0, facing: 1, crouching: false }, what); state.hitstop = 1000; }; set(); window.held = setInterval(set, 4); }, what);
  await page.waitForTimeout(900);
}
// The part of the page he is in: from `left` to `right` of where he stands, the way he faces, and from `down` under the floor to `up` over it, in units of the stage.
const around = (page, facing, [left, right, down, up]) => page.evaluate(([facing, left, right, down, up]) => {
  const t = window.__trial, v = t.view.model, f = t.state.fighters[0], s = v.scale, x = v.offX + f.x * s, y = v.offY + v.floor * s, x0 = Math.max(0, x + (facing > 0 ? -left : -right) * s), y0 = Math.max(0, y - up * s);
  return { x: x0, y: y0, width: Math.min(window.innerWidth, x + (facing > 0 ? right : left) * s) - x0, height: Math.min(window.innerHeight, y + down * s) - y0 };
}, [facing, left, right, down, up]);
const LARGE = { width: 1400, height: 1000 }, GAME = { width: 844, height: 390 }, BODY = [190, 250, 25, 265];
for (const [name, size] of [['game', GAME], ['large', LARGE]]) for (const facing of [1, -1]) test(`josephlook ${name} ${facing}`, async ({ page }) => {
  test.setTimeout(300_000); await page.setViewportSize(size); const errors = await open(page, WHO);
  for (const id of Object.keys(LOOKS)) { await hold(page, { ...LOOKS.idle, facing }); await hold(page, { ...LOOKS[id], facing }); await shot(page, `look-${WHO}-${name}-${id}-${side(facing)}`, name === 'large' ? await around(page, facing, BODY) : undefined); }
  expect(errors).toEqual([]);
});
// The head, large: on a large page that lies (one that stands shows the poster that says to turn the phone), the view is brought near until he fills its height, and only his head and shoulders are kept.
test.describe('near', () => {
  test.use({ viewport: { width: 2000, height: 1400 }, deviceScaleFactor: 2 });
  for (const facing of [1, -1]) test(`josephlook head ${facing}`, async ({ page }) => {
    test.setTimeout(300_000); const errors = await open(page, WHO); await hold(page, { ...LOOKS.idle, facing });
    await shot(page, `look-${WHO}-tall-${side(facing)}`, await around(page, facing, [62, 62, -128, 222]));
    await page.evaluate(() => { const t = window.__trial; t.zoom((0.96 * window.innerHeight) / (265 * t.view.model.scale)); }); await page.waitForTimeout(4000);
    await shot(page, `look-${WHO}-head-${side(facing)}`, await around(page, facing, [62, 62, -128, 222])); await shot(page, `look-${WHO}-apron-${side(facing)}`, await around(page, facing, [70, 70, -55, 150]));
    expect(errors).toEqual([]);
  });
});
// The heavy kick, the ticks of the blow (13 to 20), his lap and the leg that kicks from near: two pixels a point on the large page.
// Held: each tick with what hangs at rest in it, as when the blow lands and the game stands on it.
const LAP = [75, 175, -50, 215];
test.describe('blow', () => {
  test.use({ viewport: LARGE, deviceScaleFactor: 2 });
  for (const facing of [1, -1]) test(`josephlook k2 held ${facing}`, async ({ page }) => {
    test.setTimeout(600_000); const errors = await open(page, WHO);
    for (let t = 13; t <= 20; t++) { await hold(page, { ...LOOKS.idle, facing }); await hold(page, hit('K2', t, { facing })); await shot(page, `look-${WHO}-k2held${side(facing)}-${String(t).padStart(2, '0')}`, await around(page, facing, LAP)); }
    expect(errors).toEqual([]);
  });
  // As it goes: the clock of the page is stopped and moved by hand, one frame a picture, so that what hangs is where the springs have it in that tick.
  for (const facing of [1, -1]) test(`josephlook k2 goes ${facing}`, async ({ page }) => {
    test.setTimeout(600_000); await page.clock.install(); const errors = await open(page, WHO); await hold(page, { ...LOOKS.idle, facing });
    await page.clock.pauseAt(Date.now() + 3000);
    await page.evaluate((facing) => { const { state } = window.__trial, [f, o] = state.fighters; clearInterval(window.held); o.x = facing > 0 ? 1550 : 50; state.hitstop = 0; Object.assign(f, { action: 'attack', moveId: 'K2', actionTick: 0, moveConnect: null, facing }); window.held = setInterval(() => { f.facing = facing; }, 4); }, facing);
    const seen = new Set();
    for (let i = 0; i < 40; i++) {
      await page.clock.runFor(16); const [action, tick] = await page.evaluate(() => { const f = window.__trial.state.fighters[0]; return [f.action, f.actionTick]; });
      if (action !== 'attack' || tick < 13 || tick > 20 || seen.has(tick)) continue;
      seen.add(tick); await shot(page, `look-${WHO}-k2goes${side(facing)}-${String(tick).padStart(2, '0')}`, await around(page, facing, LAP));
    }
    expect([...seen].sort()).toEqual([13, 14, 15, 16, 17, 18, 19, 20]); expect(errors).toEqual([]);
  });
});
