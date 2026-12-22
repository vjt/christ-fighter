import { test, expect } from '@playwright/test';
import { shot } from './helpers.js';
// Pictures only, not for main: one in 3D in the trial page, in what he does, both ways.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const hit = (moveId, actionTick, more = {}) => ({ action: 'attack', moveId, actionTick, ...more });
const WHO = 'bue', LOOKS = { idle: { action: 'idle' }, walk: { action: 'walkF' }, block: { action: 'blockstun', stun: 60 }, crouch: { action: 'crouch' }, heavy: hit('H', 15), kick: hit('K1', 9), kickH: hit('K2', 16), gore: hit('incornata', 18), jairH: hit('jH', 11, { y: 90 }),
  ...Object.fromEntries([4, 5, 6, 7, 8].map((t) => [`toss${t}`, hit('scornata', t)])) };
const open = async (page) => { const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); await page.goto(`./trial/#touch,char=${WHO},view=model`); await page.waitForFunction(() => window.__trial?.scene && window.__trial.drawnReady, null, { timeout: 30_000 }); await page.waitForTimeout(1500); return errors; };
async function hold(page, what) {
  await page.evaluate((what) => { const { state } = window.__trial; clearInterval(window.held); const set = () => { Object.assign(state.fighters[0], { moveId: null, moveConnect: null, actionTick: 0, y: 0, vy: 0, facing: 1, crouching: false }, what); state.hitstop = 1000; }; set(); window.held = setInterval(set, 4); }, what);
  await page.waitForTimeout(900);
}
for (const [name, size, some] of [['large', { width: 1400, height: 1000 }, Object.keys(LOOKS)], ['game', { width: 844, height: 390 }, ['toss5', 'toss6', 'toss7', 'kickH', 'heavy', 'crouch', 'idle', 'walk', 'block']]]) for (const facing of [1, -1]) test(`oxlook ${name} ${facing}`, async ({ page }) => {
  test.setTimeout(240_000); await page.setViewportSize(size); const errors = await open(page);
  for (const id of some) { await hold(page, { ...LOOKS.idle, facing }); await hold(page, { ...LOOKS[id], facing }); await shot(page, `look-${name}-${id}-${facing > 0 ? 'r' : 'l'}`); }
  expect(errors).toEqual([]);
});
