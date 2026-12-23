import { test, expect } from '@playwright/test';
import { boot, press, sb, shot, touchDriver } from './helpers.js';
// Pictures only, not for main: La Madonna in 3D in the trial page, in what she does, both ways. Made as the pictures of the ox are (branch bue3d-look).
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const hit = (moveId, actionTick, more = {}) => ({ action: 'attack', moveId, actionTick, ...more });
const LOOKS = { idle: { action: 'idle' }, walk: { action: 'walkF' }, block: { action: 'blockstun', stun: 60 }, crouch: { action: 'crouch' }, slap: hit('L1', 6), bite: hit('H', 11), whip: hit('K2', 15), coda: hit('coda', 9), super: hit('peccato', 13) };
const GLORY = { glory60: hit('glory', 60), glory150: hit('glory', 150), super6: hit('peccato', 6), super13: hit('peccato', 13), super30: hit('peccato', 30), gold: { action: 'idle', charged: 1 } };
const WHO = 'madonna', side = (facing) => (facing > 0 ? 'r' : 'l');
const open = async (page, more = '') => { const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); await page.goto(`./trial/#touch,char=${WHO},view=model${more}`); await page.waitForFunction(() => window.__trial?.scene && window.__trial.drawnReady, null, { timeout: 30_000 }); await page.waitForTimeout(1500); return errors; };
async function hold(page, { charged = 0, ...what }) {
  await page.evaluate(([what, charged]) => { const { state } = window.__trial; clearInterval(window.held); const set = () => { const f = state.fighters[0]; Object.assign(f, { moveId: null, moveConnect: null, actionTick: 0, y: 0, vy: 0, facing: 1, crouching: false }, what); f.status.charged = charged; state.hitstop = 1000; }; set(); window.held = setInterval(set, 4); }, [what, charged]);
  await page.waitForTimeout(900);
}
// The part of the page she is in: from `left` to `right` of where she stands, the way she faces, and from `down` under the floor to `up` over it, in units of the stage.
const around = (page, facing, [left, right, down, up]) => page.evaluate(([facing, left, right, down, up]) => {
  const t = window.__trial, v = t.view.model, f = t.state.fighters[0], s = v.scale, x = v.offX + f.x * s, y = v.offY + v.floor * s, x0 = Math.max(0, x + (facing > 0 ? -left : -right) * s), y0 = Math.max(0, y - up * s);
  return { x: x0, y: y0, width: Math.min(window.innerWidth, x + (facing > 0 ? right : left) * s) - x0, height: Math.min(window.innerHeight, y + down * s) - y0 };
}, [facing, left, right, down, up]);
const LARGE = { width: 1400, height: 1000 }, GAME = { width: 844, height: 390 }, MIDDLE = { width: 1100, height: 600 }, BODY = [230, 270, 25, 265];
for (const [name, size] of [['game', GAME], ['large', LARGE]]) for (const facing of [1, -1]) test(`madonnalook ${name} ${facing}`, async ({ page }) => {
  test.setTimeout(300_000); await page.setViewportSize(size); const errors = await open(page);
  for (const id of Object.keys(LOOKS)) { await hold(page, { ...LOOKS.idle, facing }); await hold(page, { ...LOOKS[id], facing }); await shot(page, `look-${WHO}-${name}-${id}-${side(facing)}`, name === 'large' ? await around(page, facing, BODY) : undefined); }
  expect(errors).toEqual([]);
});
// The Trasfigurazione (the pose of who has won), the super and the gold after it, large, with her face.
for (const facing of [1, -1]) test(`madonnalook glory ${facing}`, async ({ page }) => {
  test.setTimeout(300_000); await page.setViewportSize(LARGE); const errors = await open(page);
  for (const id of Object.keys(GLORY)) { await hold(page, { ...LOOKS.idle, facing }); await hold(page, { ...GLORY[id], facing }); await shot(page, `look-${WHO}-glory-${id}-${side(facing)}`, await around(page, facing, BODY)); }
  expect(errors).toEqual([]);
});
// The head, large: on a large page that lies, the view is brought near until she fills its height, and only her head and shoulders are kept. In guard and blocking: the hands by the face.
test.describe('near', () => {
  test.use({ viewport: { width: 2000, height: 1400 }, deviceScaleFactor: 2 });
  for (const facing of [1, -1]) test(`madonnalook head ${facing}`, async ({ page }) => {
    test.setTimeout(300_000); const errors = await open(page); await hold(page, { ...LOOKS.idle, facing });
    await page.evaluate(() => { const t = window.__trial; t.zoom((0.96 * window.innerHeight) / (265 * t.view.model.scale)); }); await page.waitForTimeout(4000);
    for (const id of ['idle', 'block', 'crouch']) { await hold(page, { ...LOOKS.idle, facing }); await hold(page, { ...LOOKS[id], facing }); await shot(page, `look-${WHO}-head-${id}-${side(facing)}`, await around(page, facing, id === 'crouch' ? [85, 85, -40, 150] : [85, 85, -115, 225])); }
    expect(errors).toEqual([]);
  });
});
// Two of her: the second in the other colour.
test('madonnalook second colour', async ({ page }) => {
  test.setTimeout(300_000); await page.setViewportSize(LARGE); const errors = await open(page, ',two');
  await page.evaluate(() => { const { state } = window.__trial; clearInterval(window.held); const set = () => { state.fighters.forEach((f, i) => Object.assign(f, { x: i ? 890 : 710, y: 0, vx: 0, vy: 0, facing: i ? -1 : 1, action: 'idle', actionTick: 0, moveId: null, moveConnect: null, crouching: false })); state.hitstop = 1000; }; set(); window.held = setInterval(set, 4); });
  await page.waitForTimeout(2500); await shot(page, `look-${WHO}-two`); expect(errors).toEqual([]);
});
// Coils and slither as they go: the clock of the page is stopped and moved by hand, one frame a picture, so that the veil is where its springs have it in that tick.
for (const [move, frames] of [['spire', 50], ['strisciata', 44]]) for (const facing of [1, -1]) test(`madonnalook ${move} goes ${facing}`, async ({ page }) => {
  test.setTimeout(600_000); await page.clock.install(); await page.setViewportSize(MIDDLE); const errors = await open(page); await hold(page, { ...LOOKS.idle, facing });
  await page.clock.pauseAt(Date.now() + 3000);
  await page.evaluate(([facing, move]) => { const { state } = window.__trial, [f, o] = state.fighters; clearInterval(window.held); o.x = facing > 0 ? 1550 : 50; f.x = facing > 0 ? 700 : 900; state.hitstop = 0; Object.assign(f, { action: 'attack', moveId: move, actionTick: 0, moveConnect: null, facing }); window.held = setInterval(() => { f.facing = facing; }, 4); }, [facing, move]);
  for (let i = 0; i < frames; i++) {
    await page.clock.runFor(16); const at = await page.evaluate(() => { const f = window.__trial.state.fighters[0]; return `${f.action}${f.actionTick}`; });
    await shot(page, `look-${WHO}-${move}${side(facing)}-${String(i).padStart(2, '0')}-${at}`, await around(page, facing, [250, 330, 25, 265]));
  }
  expect(errors).toEqual([]);
});
// La Conversione, in the game, in 3D: as finish.phone.spec.js gets to a finisher on touch. The clock of the phase stands still for each tap, and then goes.
const stay = (page, from = 0, phase = 'finish') => page.waitForFunction(([from, phase]) => {
  const s = window.__sb.state, at = s.phaseTicks; if (s.phase !== phase || at < from) return false;
  const run = (value) => Object.defineProperty(s, 'phaseTicks', { value, writable: true, configurable: true, enumerable: true });
  Object.defineProperty(s, 'phaseTicks', { get: () => at, set: (n) => { if (n !== at + 1) run(n); }, configurable: true, enumerable: true }); return true;
}, [from, phase], { timeout: 60_000 });
const run = (page) => sb(page, () => { const s = window.__sb.state; s.phaseTicks = s.phaseTicks; });
test('madonnalook the convert', async ({ page }) => {
  test.setTimeout(600_000); await page.setViewportSize(GAME); const { errors } = await boot(page, 'p1=madonna,p2=babbo,cpu=off,seed=1,touch,figures=3d');
  await page.waitForFunction(() => window.__sb.artReady); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!');
  await page.waitForFunction(() => window.__sb.solid.count >= 2, null, { timeout: 120_000 }); await press(page, 'BOTTE!');
  await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 60_000 });
  expect(await sb(page, () => window.__sb.solid.on)).toBe(true);
  await sb(page, () => { const s = window.__sb.state, [a, b] = s.fighters; a.x = 440; b.x = 520; b.hp = 5; b.carisma.used = true; s.wins = [1, 0]; });
  const L = await sb(page, () => JSON.parse(JSON.stringify(window.__sb.layout))), td = touchDriver(page);
  await td.tap(L.buttons.light.cx, L.buttons.light.cy);
  await page.waitForFunction(() => window.__sb.state.phase === 'finish', null, { timeout: 60_000 });
  for (const [i, beat] of [90, 180, 270].entries()) {
    await stay(page, beat - 2); await shot(page, `look-${WHO}-convert-${i}0-beat`);
    await td.tap(L.swipeZone.x + 80, L.swipeZone.y + 120);
    await page.waitForFunction((n) => window.__sb.state.finish.results.length === n, i + 1, { timeout: 60_000 });
    expect(await sb(page, () => window.__sb.state.finish.results.every(Boolean))).toBe(true);
    await run(page);
    if (i < 2) for (const k of [1, 2, 3]) { await stay(page, beat + 22 * k); await shot(page, `look-${WHO}-convert-${i}${k}`); await run(page); }
  }
  for (let k = 0; k < 10; k++) { await stay(page, 5 + 15 * k, 'fatality'); await shot(page, `look-${WHO}-convert-3${k}-fatality${5 + 15 * k}`); await run(page); }
  expect(errors).toEqual([]);
});
// The sheet after the new build: the crouching sweep and lying down (the belly), her armpits and her back (turned on herself), the fall tick by tick, and the North Pole.
const SHEET = { idle: LOOKS.idle, whip: LOOKS.whip, super: LOOKS.super, sweep: hit('cK', 9), down: { action: 'down' } };
for (const facing of [1, -1]) test(`madonnasheet body ${facing}`, async ({ page }) => {
  test.setTimeout(300_000); await page.setViewportSize(LARGE); const errors = await open(page);
  for (const id of Object.keys(SHEET)) { await hold(page, { ...LOOKS.idle, facing }); await hold(page, { ...SHEET[id], facing }); await page.waitForTimeout(800); await shot(page, `look-${WHO}-sheet-${id}-${side(facing)}`, await around(page, facing, BODY)); }
  expect(errors).toEqual([]);
});
test.describe('near again', () => {
  test.use({ viewport: { width: 2000, height: 1400 }, deviceScaleFactor: 1 });
  test('madonnasheet round', async ({ page }) => {
    test.setTimeout(300_000); const errors = await open(page); await hold(page, { ...LOOKS.idle, facing: 1 });
    await page.evaluate(() => { const t = window.__trial; t.zoom((0.96 * window.innerHeight) / (265 * t.view.model.scale)); }); await page.waitForTimeout(4000);
    for (const id of ['idle', 'block']) { await hold(page, { ...LOOKS.idle, facing: 1 }); await hold(page, { ...LOOKS[id], facing: 1 });
      for (const deg of [0, -40, -80, 110, 150]) {
        await page.evaluate((a) => { window.__trial.scene.cast[0].puppet.root.rotation.y = a; }, (deg * Math.PI) / 180); await page.waitForTimeout(500);
        await shot(page, `look-${WHO}-round-${id}-${deg < 0 ? 'm' : 'p'}${Math.abs(deg)}`, await around(page, 1, [100, 100, -70, 235]));
      } await page.evaluate(() => { window.__trial.scene.cast[0].puppet.root.rotation.y = 0; }); }
    expect(errors).toEqual([]);
  });
});
for (const facing of [1, -1]) test(`madonnasheet fall ${facing}`, async ({ page }) => {
  test.setTimeout(600_000); await page.clock.install(); await page.setViewportSize(MIDDLE); const errors = await open(page); await hold(page, { ...LOOKS.idle, facing });
  await page.clock.pauseAt(Date.now() + 3000);
  await page.evaluate((facing) => { const { state } = window.__trial, [f, o] = state.fighters; clearInterval(window.held); o.x = facing > 0 ? 1550 : 50; f.x = 800; state.hitstop = 0; Object.assign(f, { action: 'knockdown', actionTick: 0, moveId: null, moveConnect: null, vy: 9, vx: -4 * facing, y: 1, facing }); }, facing);
  for (let i = 0; i < 34; i++) {
    await page.clock.runFor(16); const at = await page.evaluate(() => { const f = window.__trial.state.fighters[0]; return `${f.action}${f.actionTick}`; });
    await shot(page, `look-${WHO}-fall${side(facing)}-${String(i).padStart(2, '0')}-${at}`, await around(page, facing, [330, 330, 25, 265]));
  }
  expect(errors).toEqual([]);
});
test('madonnasheet pole', async ({ page }) => {
  test.setTimeout(300_000); await page.setViewportSize(GAME); const errors = [];
  await page.goto(`./trial/#touch,full,view=model,char=${WHO},two,place=pole`);
  await page.waitForFunction(() => window.__trial?.scene && window.__trial.drawnReady && window.__trial.stage.ready && window.__trial.stage.place.id === 'pole', null, { timeout: 30_000 });
  await page.evaluate(() => { const t = window.__trial; const set = () => t.state.fighters.forEach((f, i) => { t.state.hitstop = 1000; Object.assign(f, { x: 640 + (i ? 1 : -1) * 130, y: 0, vy: 0, facing: i ? -1 : 1, action: 'idle', actionTick: 0, moveId: null, moveConnect: null, crouching: false }); }); set(); window.held = setInterval(set, 4); });
  await page.waitForTimeout(4000); await shot(page, `look-${WHO}-pole`); expect(errors).toEqual([]);
});
// The shoulders: guard, block and crouched block, both ways, as the camera of the game sees them and turned to both sides; and the moves that take the arms highest. `before`: the model there was, from before.glb beside this file, in the same light.
const old = async (page, when) => { if (when === 'before') await page.route('**/models/madonna.glb*', (route) => route.fulfill({ path: new URL('before.glb', import.meta.url).pathname, contentType: 'model/gltf-binary' })); };
test.describe('shoulders', () => {
  test.use({ viewport: { width: 2000, height: 1400 }, deviceScaleFactor: 1 });
  const ALL = { idle: LOOKS.idle, block: LOOKS.block, cblock: { ...LOOKS.block, crouching: true }, glory: GLORY.glory60, super: GLORY.super6, coda: LOOKS.coda };
  for (const when of ['before', 'after']) for (const facing of [1, -1]) test(`madonnasleeve ${when} ${facing}`, async ({ page }) => {
    test.setTimeout(400_000); await old(page, when); const errors = await open(page); await hold(page, { ...LOOKS.idle, facing });
    await page.evaluate(() => { const t = window.__trial; t.zoom((0.96 * window.innerHeight) / (265 * t.view.model.scale)); }); await page.waitForTimeout(3000);
    for (const id of Object.keys(ALL)) { await hold(page, { ...LOOKS.idle, facing }); await hold(page, { ...ALL[id], facing });
      for (const deg of ['idle', 'block', 'cblock'].includes(id) ? [0, -45, 45] : [0]) {
        await page.evaluate((a) => { window.__trial.scene.cast[0].puppet.root.rotation.y = a; }, (deg * Math.PI) / 180); await page.waitForTimeout(400);
        await shot(page, `look-${WHO}-sleeve-${when}-${id}-${side(facing)}-${deg < 0 ? 'm' : 'p'}${Math.abs(deg)}`, await around(page, facing, id === 'cblock' ? [110, 110, 0, 165] : [110, 110, -85, 260]));
      } await page.evaluate(() => { window.__trial.scene.cast[0].puppet.root.rotation.y = 0; }); }
    expect(errors).toEqual([]);
  });
});
// The same at the size of the game, on a phone and in its pixels: two of her.
test.describe('shoulders in the game', () => {
  test.use({ viewport: GAME, deviceScaleFactor: 3 });
  for (const when of ['before', 'after']) test(`madonnasleeve game ${when}`, async ({ page }) => {
    test.setTimeout(400_000); await old(page, when);
    await page.goto(`./trial/#touch,full,view=model,char=${WHO},two,place=stable`);
    await page.waitForFunction(() => window.__trial?.scene && window.__trial.drawnReady && window.__trial.stage.ready, null, { timeout: 60_000 });
    for (const [id, look] of Object.entries({ idle: LOOKS.idle, block: LOOKS.block, cblock: { ...LOOKS.block, crouching: true } })) {
      await page.evaluate((look) => { const t = window.__trial; clearInterval(window.held); const set = () => t.state.fighters.forEach((f, i) => { t.state.hitstop = 1000; Object.assign(f, { x: 640 + (i ? 1 : -1) * 110, y: 0, vy: 0, facing: i ? -1 : 1, actionTick: 0, moveId: null, moveConnect: null, crouching: false }, look); }); set(); window.held = setInterval(set, 4); }, look);
      await page.waitForTimeout(3000); await shot(page, `look-${WHO}-game-${when}-${id}`);
    }
  });
});
