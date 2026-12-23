import { test, expect } from '@playwright/test';
import { shot } from './helpers.js';
// Pictures only, not for main: one in 3D in the trial page, in what he does, both ways.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const hit = (moveId, actionTick, more = {}) => ({ action: 'attack', moveId, actionTick, ...more });
const LOOKS = { idle: { action: 'idle' }, walk: { action: 'walkF' }, block: { action: 'blockstun', stun: 60 }, crouch: { action: 'crouch' }, heavy: hit('H', 15), kick: hit('K1', 9), kickH: hit('K2', 16), gore: hit('incornata', 18), jairH: hit('jH', 11, { y: 90 }), sweep: hit('cH', 14), heel18: hit('cH', 18), heel25: hit('cH', 25),
  ...Object.fromEntries([4, 5, 6, 7, 8].map((t) => [`toss${t}`, hit('scornata', t)])) };
const open = async (page, who) => { const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); await page.goto(`./trial/#touch,char=${who},view=model`); await page.waitForFunction(() => window.__trial?.scene && window.__trial.drawnReady, null, { timeout: 30_000 }); await page.waitForTimeout(1500); return errors; };
async function hold(page, what) {
  await page.evaluate((what) => { const { state } = window.__trial; clearInterval(window.held); const set = () => { Object.assign(state.fighters[0], { moveId: null, moveConnect: null, actionTick: 0, y: 0, vy: 0, facing: 1, crouching: false }, what); state.hitstop = 1000; }; set(); window.held = setInterval(set, 4); }, what);
  await page.waitForTimeout(900);
}
const LARGE = { width: 1400, height: 1000 }, GAME = { width: 844, height: 390 }, CHANGED = ['block', 'crouch', 'sweep', 'heel18', 'heel25'];
for (const [who, name, size, some] of [['bue', 'large', LARGE, Object.keys(LOOKS)], ['asinello', 'large', LARGE, ['idle', 'block', 'heavy', 'crouch']], ['bue', 'game', GAME, ['toss5', 'toss6', 'toss7', 'kickH', ...CHANGED]], ['babbo', 'large', LARGE, CHANGED], ['babbo', 'game', GAME, CHANGED]]) for (const facing of [1, -1]) test(`oxlook ${who} ${name} ${facing}`, async ({ page }) => {
  test.setTimeout(300_000); await page.setViewportSize(size); const errors = await open(page, who);
  for (const id of some) { await hold(page, { ...LOOKS.idle, facing }); await hold(page, { ...LOOKS[id], facing }); await shot(page, `look-${who}-${name}-${id}-${facing > 0 ? 'r' : 'l'}`); }
  expect(errors).toEqual([]);
});
for (const who of ['bue', 'asinello']) for (const facing of [1, -1]) test(`oxwin ${who} ${facing}`, async ({ page }) => {
  test.setTimeout(300_000); await page.setViewportSize(LARGE); const errors = await open(page, who);
  for (const tick of [26, 42]) { await hold(page, { ...LOOKS.idle, facing }); await hold(page, { ...hit('glory', tick), facing }); await shot(page, `look-${who}-win-${tick}-${facing > 0 ? 'r' : 'l'}`); }
  expect(errors).toEqual([]);
});
