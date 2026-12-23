import { test, expect } from '@playwright/test';
import { shot } from './helpers.js';
// Pictures only, not for main: the cloth of who fights in 3D, on the trial page, at given ticks of what he does. The clock of the page is moved by hand, so what hangs is where the springs have it in that tick.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 2 });
const WHAT = [
  ['gesu', 'cacciata', [34, 36, 38, 40]], ['gesu', 'glory', [14, 16, 36]], ['gesu', 'moltiplica', [12, 16]],
  ['giuseppe', 'bottega', [32, 34, 36]], ['giuseppe', 'glory', [12, 14, 36]],
];
const side = (facing) => (facing > 0 ? 'r' : 'l'), BODY = [170, 190, 25, 300];
const around = (page, [left, right, down, up]) => page.evaluate(([left, right, down, up]) => {
  const t = window.__trial, v = t.view.model, f = t.state.fighters[0], s = v.scale, x = v.offX + f.x * s, y = v.offY + v.floor * s, x0 = Math.max(0, x - left * s), y0 = Math.max(0, y - up * s);
  return { x: x0, y: y0, width: Math.min(window.innerWidth, x + right * s) - x0, height: Math.min(window.innerHeight, y + down * s) - y0 };
}, [left, right, down, up]);
for (const [who, id, ticks] of WHAT) for (const facing of [1, -1]) test(`clothlook ${who} ${id} ${side(facing)}`, async ({ page }) => {
  test.setTimeout(300_000); await page.clock.install(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`./trial/#touch,char=${who},view=model`); await page.waitForFunction(() => window.__trial?.scene && window.__trial.drawnReady, null, { timeout: 60_000 }); await page.waitForTimeout(1500);
  await page.evaluate((facing) => { const { state } = window.__trial, set = () => { Object.assign(state.fighters[0], { action: 'idle', moveId: null, moveConnect: null, actionTick: 0, x: 800, y: 0, vy: 0, facing, crouching: false }); state.hitstop = 1000; }; set(); window.held = setInterval(set, 4); }, facing);
  await page.waitForTimeout(900); await page.clock.pauseAt(Date.now() + 3000);
  await page.evaluate(([id, facing]) => {
    const { state } = window.__trial, [f, o] = state.fighters; clearInterval(window.held); o.x = facing > 0 ? 1550 : 50; state.hitstop = 0; window.began = state.tick;
    if (id === 'down') Object.assign(f, { action: 'knockdown', actionTick: 0, vy: 9, vx: -4 * facing, y: 1 });
    else if (id !== 'idle' && id !== 'walkF' && id !== 'jump') Object.assign(f, { action: 'attack', moveId: id, actionTick: 0, moveConnect: null, facing });
  }, [id, facing]);
  const key = id === 'walkF' ? (facing > 0 ? 'KeyD' : 'KeyA') : id === 'jump' ? 'KeyW' : null; if (key) await page.keyboard.down(key);
  const seen = new Set();
  for (let i = 0; i < 160 && seen.size < ticks.length; i++) {
    await page.clock.runFor(16); const t = await page.evaluate(() => window.__trial.state.tick - window.began); if (id === 'jump' && t >= 2) await page.keyboard.up(key);
    if (!ticks.includes(t) || seen.has(t)) continue;
    seen.add(t); await shot(page, `cloth-${who}-${id}-${side(facing)}-${String(t).padStart(2, '0')}`, await around(page, BODY));
  }
  expect([...seen]).toEqual(ticks); expect(errors).toEqual([]);
});
