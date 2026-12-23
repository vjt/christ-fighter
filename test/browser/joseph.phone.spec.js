import { test, expect } from '@playwright/test';
import { T } from '../../src/data/strings.js';
import { boot, mapHere, press, sb, shot } from './helpers.js';

// Pictures only, not to land: San Giuseppe as he was at f0e564a, as he is here, and painted, at the same ticks. gh workflow run one.yml --ref giuseppe-2 -f test='joseph: solid'
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 2 });
test.skip(!/^joseph/.test(process.env.TEST ?? ''), 'by hand');
const WAS = 'https://raw.githubusercontent.com/vjt/christ-fighter/f0e564a/assets/models/giuseppe.glb', MOST = 12, ID = 'giuseppe';
function install() { // as in rules.phone.spec.js: the frames come when they are asked for
  const real = window.requestAnimationFrame.bind(window), TICK = 1000 / 60 + 1e-7; let next = null, now = 0, held = false;
  window.requestAnimationFrame = (f) => { if (held) { next = f; return 0; } return real((t) => { now = t; f(t); }); };
  window.__clock = { hold: () => new Promise((done) => { held = true; const wait = () => (next ? done() : setTimeout(wait, 5)); wait(); }), go(n) { const f = next; next = null; now += n * TICK; f(now); return window.__sb.state.tick; } };
}
async function go(page, n) { for (let left = n; left > 0; left -= MOST) await sb(page, (k) => window.__clock.go(k), Math.min(MOST, left)); }
async function begin(page, place, how) {
  test.setTimeout(400_000); await page.setViewportSize({ width: 844, height: 390 }); await page.addInitScript(install);
  if (how === 'before') { const r = await fetch(WAS); expect(r.ok).toBe(true); const body = Buffer.from(await r.arrayBuffer()); let given = 0; await page.route('**/giuseppe.glb', (route) => { given++; return route.fulfill({ body, contentType: 'model/gltf-binary' }); }); page.given = () => given; }
  const { errors } = await boot(page, `p1=${ID},p2=${ID},cpu=off,seed=1,touch${how === 'painted' ? '' : ',figures=3d'}`);
  await page.waitForFunction(() => window.__sb.artReady); await sb(page, () => window.__sb.look); await mapHere(page); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', T.place, T.places[place]);
  if (how !== 'painted') await page.waitForFunction(() => window.__sb.solid.count >= 1, null, { timeout: 90_000 });
  await page.waitForFunction((p) => (document.documentElement.dataset.place ?? 'stable') === p, place, { timeout: 60_000 });
  await press(page, 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 60_000 });
  expect(await sb(page, () => !!window.__sb.solid?.on)).toBe(how !== 'painted'); if (how === 'before') expect(page.given()).toBeGreaterThan(0); await sb(page, () => window.__clock.hold());
  await sb(page, () => { for (const f of window.__sb.state.fighters) if ('used' in f.carisma) f.carisma.used = true; }); return errors;
}
const stand = async (page, x, y) => { await sb(page, ([x, y]) => { const { fighters } = window.__sb.state; fighters[0].x = x; fighters[1].x = y; window.__sb.state.timer = 2400; }, [x, y]); await go(page, 60); };
// The same tick of the place in all of them, so that the fire of its lamps is the same.
const still = (page) => sb(page, () => { const s = window.__sb.state; s.hitstop = 1000; for (const t of [4000, 5000]) { s.tick = t; window.__clock.go(1); } });
for (const how of ['before', 'solid', 'painted']) for (const place of ['stable', 'pole', 'golgotha']) test(`joseph: ${how}, ${place}`, async ({ page }) => {
  const errors = await begin(page, place, how), see = (name, clip) => shot(page, `joseph-${how}-${place}-${name}`, clip);
  await stand(page, 380, 620); await still(page); await see('guard');
  if (place === 'stable') {
    await sb(page, () => { window.__sb.state.hitstop = 0; }); await stand(page, 380, 900);
    for (const facing of [1, -1]) {
      await sb(page, (facing) => { const { fighters: [f, o] } = window.__sb.state; f.x = 480; o.x = facing > 0 ? 1000 : 60; }, facing); await go(page, 40);
      await sb(page, () => { Object.assign(window.__sb.state.fighters[0], { action: 'attack', moveId: 'K2', actionTick: 0, moveConnect: null }); });
      for (let t = 1; t <= 17; t++) { await go(page, 1); if (t >= 13) { console.log('JOSEPH', how, facing, t, await sb(page, () => JSON.stringify((({ x, action, moveId, actionTick, facing }) => ({ x, action, moveId, actionTick, facing }))(window.__sb.state.fighters[0])))); await see(`k2${facing > 0 ? 'r' : 'l'}-${t}`); } }
      await go(page, 60);
    }
    await stand(page, 380, 620); await page.keyboard.down('KeyS'); await go(page, 24); await see('crouch'); await page.keyboard.up('KeyS'); await go(page, 30);
    await sb(page, () => { for (const f of window.__sb.state.fighters) f.status.charged = 1; }); await stand(page, 380, 620); await see('gold');
  }
  expect(errors).toEqual([]);
});
