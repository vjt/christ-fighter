import { test, expect } from '@playwright/test';
import { boot, press, sb, shot } from './helpers.js';

// Pictures only, not for main: the ox and his double, in 3D and painted, at the same tick.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 2 });
const MOST = 12;
function install() { // as in rules.phone.spec.js: the frames come when they are asked for
  const real = window.requestAnimationFrame.bind(window), TICK = 1000 / 60 + 1e-7; let next = null, now = 0, held = false;
  window.requestAnimationFrame = (f) => { if (held) { next = f; return 0; } return real((t) => { now = t; f(t); }); };
  window.__clock = { hold: () => new Promise((done) => { held = true; const wait = () => (next ? done() : setTimeout(wait, 5)); wait(); }), go(n) { const f = next; next = null; now += n * TICK; f(now); return window.__sb.state.tick; } };
}
async function go(page, n) { for (let left = n; left > 0; left -= MOST) await sb(page, (k) => window.__clock.go(k), Math.min(MOST, left)); }
const changed = (page, file, ...pairs) => page.route(`**/${file}`, async (route) => { const r = await route.fetch(); let js = await r.text(); for (const [from, to] of pairs) { if (!js.includes(from)) throw new Error(`${file} is another`); js = js.replace(from, to); } await route.fulfill({ response: r, body: js }); });
async function begin(page, a, b, place, solid) {
  test.setTimeout(400_000); await page.setViewportSize({ width: 844, height: 390 }); await page.addInitScript(install);
  await changed(page, 'render/late.js', ["HOME[ids[1]] ?? 'stable'", `'${place}'`]);
  const { errors } = await boot(page, `p1=${a},p2=${b},cpu=off,seed=1,touch${solid ? ',figures=3d' : ''}`);
  await page.waitForFunction(() => window.__sb.artReady); await sb(page, () => window.__sb.look); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!');
  if (solid) await page.waitForFunction((n) => window.__sb.solid.count >= n, new Set([a, b]).size, { timeout: 90_000 });
  await page.waitForFunction((p) => (document.documentElement.dataset.place ?? 'stable') === p, place, { timeout: 60_000 });
  await press(page, 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 60_000 });
  expect(await sb(page, () => window.__sb.solid?.on ?? false)).toBe(solid); await sb(page, () => window.__clock.hold());
  await stand(page); return errors;
}
const stand = async (page, [x, y] = [380, 620]) => { await sb(page, (at) => { const { fighters } = window.__sb.state; fighters[0].x = at[0]; fighters[1].x = at[1]; }, [x, y]); await go(page, 60); };
const still = async (page) => { await sb(page, () => { window.__sb.state.hitstop = 1000; for (const t of [4000, 5000]) { window.__sb.state.tick = t; window.__clock.go(1); } }); };
for (const solid of [true, false]) {
  const kind = solid ? 'solid' : 'painted';
  for (const place of ['stable', 'pole', 'golgotha']) test(`oxguard ${kind} ${place}`, async ({ page }) => {
    const errors = await begin(page, 'bue', 'bue', place, solid); await still(page); await shot(page, `lamp-${place}-bue-${kind}`);
    if (place === 'stable') { await sb(page, () => { window.__sb.state.fighters[0].status.charged = 1; window.__sb.state.hitstop = 0; }); await go(page, 20); await shot(page, `lamp-gold-${kind}`); } expect(errors).toEqual([]);
  });
  test(`oxright ${kind}`, async ({ page }) => { const errors = await begin(page, 'asinello', 'bue', 'stable', solid); await still(page); await shot(page, `lamp-right-bue-${kind}`); expect(errors).toEqual([]); });
  test(`oxwin ${kind}`, async ({ page }) => {
    const errors = await begin(page, 'bue', 'bue', 'stable', solid); await stand(page, [430, 620]);
    for (const w of [0, 1]) { await sb(page, (winner) => { const s = window.__sb.state; s.phase = 'matchEnd'; s.phaseTicks = 0; s.result = { winner, fatality: null, forgiven: false }; }, w); await go(page, 40); await shot(page, `lamp-win${w}-${kind}`); }
    expect(errors).toEqual([]);
  });
  for (const loser of [1, 0]) test(`oxend ${kind} ${loser}`, async ({ page }) => {
    const errors = await begin(page, 'bue', 'bue', 'stable', solid); await stand(page, [430, 600]);
    await sb(page, (i) => { const f = window.__sb.state.fighters[i]; Object.assign(f, { action: 'knockdown', actionTick: 0, moveId: null, vy: 9, vx: -4 * f.facing, y: 1, hp: 0 }); }, loser);
    let at = 0; for (const t of [60]) { await go(page, t - at); at = t; await shot(page, `lamp-end${loser}-${kind}-${String(t).padStart(3, '0')}`); console.log('PHASE', t, await sb(page, () => { const s = window.__sb.state; return `${s.phase} ${s.phaseTicks} ${s.fighters.map((f) => `${f.action} ${Math.round(f.x)} ${Math.round(f.y)}`)}`; })); }
    expect(errors).toEqual([]);
  });
}
