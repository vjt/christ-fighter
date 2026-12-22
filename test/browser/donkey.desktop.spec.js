import { test, expect } from '@playwright/test';
import { shot } from './helpers.js';
// Pictures only, not for main: L'Asinello in 3D on the trial page: in his poses, his head, his double, and walking and jumping tick by tick.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const hit = (moveId, actionTick, more = {}) => ({ action: 'attack', moveId, actionTick, ...more });
const LOOKS = { idle: { action: 'idle' }, walk: { action: 'walkF' }, block: { action: 'blockstun', stun: 60 }, heavy: hit('H', 10), kick: hit('K1', 6), kickH: hit('K2', 10), crouch: { action: 'crouch' }, turnkick: hit('doppio', 11), jairH: hit('jH', 8, { y: 90 }) };
const open = async (page, more = '') => { const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => { const real = window.requestAnimationFrame.bind(window), TICK = 1000 / 60 + 1e-7; let next = null, now = 0, byHand = false;
    window.requestAnimationFrame = (f) => { if (byHand) { next = f; return 0; } return real((t) => { now = t; f(t); }); };
    window.byHand = () => new Promise((done) => { byHand = true; const wait = () => (next ? done() : setTimeout(wait, 5)); wait(); });
    window.oneTick = () => { const f = next; next = null; now += TICK; f(now); }; });
  await page.goto(`./trial/#touch,char=asinello,view=model${more}`); await page.waitForFunction(() => window.__trial?.scene && window.__trial.drawnReady, null, { timeout: 30_000 }); await page.waitForTimeout(1500); return errors; };
async function hold(page, what) {
  await page.evaluate((what) => { const { state } = window.__trial; clearInterval(window.held); const set = () => { Object.assign(state.fighters[0], { moveId: null, moveConnect: null, actionTick: 0, y: 0, vy: 0, facing: 1, crouching: false }, what); state.hitstop = 1000; }; set(); window.held = setInterval(set, 4); }, what);
  await page.waitForTimeout(900);
}
const LARGE = { width: 1400, height: 1000 }, GAME = { width: 844, height: 390 }, way = (facing) => (facing > 0 ? 'r' : 'l');
for (const facing of [1, -1]) {
  for (const [name, size, some] of [['large', LARGE, ['idle', 'block', 'crouch', 'heavy', 'kickH']], ['game', GAME, Object.keys(LOOKS)]]) test(`donkeylook ${name} ${facing}`, async ({ page }) => {
    test.setTimeout(300_000); await page.setViewportSize(size); const errors = await open(page);
    for (const id of some) { await hold(page, { ...LOOKS.idle, facing }); await hold(page, { ...LOOKS[id], facing }); await shot(page, `look-asinello-${name}-${id}-${way(facing)}`); }
    expect(errors).toEqual([]);
  });
  test(`donkeylook head ${facing}`, async ({ page }) => {
    test.setTimeout(300_000); await page.setViewportSize({ width: 1700, height: 1500 }); const errors = await open(page); await page.evaluate(() => window.__trial.zoom(1.7)); await hold(page, { ...LOOKS.idle, facing });
    const at = await page.evaluate(() => { const { state, onPage } = window.__trial, f = state.fighters[0]; return onPage('model', f.x, f.y + 175); });
    await shot(page, `look-asinello-head-${way(facing)}`, { x: Math.max(0, at.x - 380), y: Math.max(0, at.y - 330), width: 760, height: 760 }); expect(errors).toEqual([]);
  });
  for (const [name, key, ticks] of [['walk', facing > 0 ? 'ArrowRight' : 'ArrowLeft', 60], ['jump', 'ArrowUp', 60]]) test(`donkeylook ${name} ${facing}`, async ({ page }) => {
    test.setTimeout(300_000); await page.setViewportSize({ width: 1500, height: 900 }); const errors = await open(page); await page.evaluate((k) => window.__trial.zoom(k), name === 'jump' ? 0.62 : 0.72);
    await page.evaluate((facing) => { const { state } = window.__trial, [f, o] = state.fighters; o.x = facing > 0 ? 1200 : 80; f.facing = facing; }, facing); await page.waitForTimeout(700); await page.evaluate(() => window.byHand());
    await page.keyboard.down(key);
    await page.evaluate(([ticks]) => { const { onPage } = window.__trial, W = 340, H = 560, C = 10, k = 0.7, w = W * k, h = H * k, sheet = document.createElement('canvas'), g = sheet.getContext('2d'); sheet.id = 'strip'; sheet.width = w * C; sheet.height = h * Math.ceil(ticks / C); g.font = '15px sans-serif'; g.fillStyle = '#fff';
      for (let i = 0; i < ticks; i++) { window.oneTick(); const f = window.__trial.state.fighters[0], p = onPage('model', f.x, f.y), x = (i % C) * w, y = Math.floor(i / C) * h, floor = onPage('model', f.x, 0).y; g.save(); g.beginPath(); g.rect(x, y, w - 2, h - 2); g.clip();
        for (const c of document.querySelectorAll('canvas')) if (!c.hidden && c.width > 600) g.drawImage(c, p.x - W / 2, floor - H + 30, W, H, x, y, w, h); g.restore(); g.fillText(`${i + 1} ${f.action}`, x + 5, y + 17); }
      sheet.style.cssText = 'position:fixed;left:0;top:0;z-index:99999'; document.body.append(sheet); }, [ticks]);
    const size = await page.evaluate(() => { const c = document.getElementById('strip'); return { width: Math.ceil(c.width), height: Math.ceil(c.height) }; });
    await page.setViewportSize(size); await page.keyboard.up(key); await shot(page, `look-asinello-${name}-${way(facing)}`); expect(errors).toEqual([]);
  });
}
for (const [name, what] of [['idle', LOOKS.idle], ['kickH', LOOKS.kickH], ['heavy', LOOKS.heavy]]) test(`donkeylook double ${name}`, async ({ page }) => {
  test.setTimeout(300_000); await page.setViewportSize({ width: 2200, height: 1300 }); const errors = await open(page, ',two'); await page.evaluate((what) => { const { state } = window.__trial; window.held = setInterval(() => { for (const f of state.fighters) Object.assign(f, { moveId: null, moveConnect: null, actionTick: 0, y: 0, vy: 0 }, what); state.hitstop = 1000; }, 4); }, what);
  await page.waitForTimeout(1500); await shot(page, `look-asinello-double-${name}`); expect(errors).toEqual([]);
});
