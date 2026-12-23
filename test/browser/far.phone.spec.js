import { test, expect } from '@playwright/test';
import { boot, press, sb, shot } from './helpers.js';

// Pictures only, not for main: shadows of those who stand under a lantern, and far from it.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 2 });
const MOST = 12;
function install() { // as in rules.phone.spec.js: the frames come when they are asked for
  const real = window.requestAnimationFrame.bind(window), TICK = 1000 / 60 + 1e-7; let next = null, now = 0, held = false;
  window.requestAnimationFrame = (f) => { if (held) { next = f; return 0; } return real((t) => { now = t; f(t); }); };
  window.__clock = { hold: () => new Promise((done) => { held = true; const wait = () => (next ? done() : setTimeout(wait, 5)); wait(); }), go(n) { const f = next; next = null; now += n * TICK; f(now); return window.__sb.state.tick; } };
}
async function go(page, n) { for (let left = n; left > 0; left -= MOST) await sb(page, (k) => window.__clock.go(k), Math.min(MOST, left)); }
const changed = (page, file, ...pairs) => page.route(`**/${file}`, async (route) => { const r = await route.fetch(); let js = await r.text(); for (const [from, to] of pairs) { if (!js.includes(from)) throw new Error(`${file} is another`); js = js.replace(from, to); } await route.fulfill({ response: r, body: js }); });
async function begin(page, a, b, place) {
  test.setTimeout(400_000); await page.setViewportSize({ width: 844, height: 390 }); await page.addInitScript(install);
  await changed(page, 'arenas/door.js', ["HOME[ids[1]] ?? 'stable'", `'${place}'`]);
  // `__night(kind)`: the light of the place, as one of the three.
  await changed(page, 'figures/solid.js', ['cut = createCut();', 'cut = createCut(); globalThis.__scene = scene;'], ['lit = of; scene.light(of ?? undefined);', 'lit = of; globalThis.__of = of; scene.light(of ?? undefined);']);
  const { errors } = await boot(page, `p1=${a},p2=${b},cpu=off,seed=1,touch,figures=3d`);
  await page.waitForFunction(() => window.__sb.artReady); await sb(page, () => window.__sb.look); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!');
  await page.waitForFunction((n) => window.__sb.solid.count >= n, new Set([a, b]).size, { timeout: 90_000 });
  await page.waitForFunction((p) => (document.documentElement.dataset.place ?? 'stable') === p, place, { timeout: 60_000 });
  await press(page, 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 60_000 });
  expect(await sb(page, () => window.__sb.solid.on)).toBe(true); await sb(page, () => window.__clock.hold());
  return errors;
}
// `x`: where the two stand; the lanterns of the stable hang at 400 and 1200.
for (const [a, b] of [['babbo', 'gesu'], ['bue', 'babbo']]) test(`farlook ${a} ${b}`, async ({ page }) => {
  const errors = await begin(page, a, b, 'stable');
  for (const [name, x] of [['under', [400, 640]], ['far', [760, 940]], ['wide', [380, 1100]]]) for (const [what, move] of [['idle', null], ['win', ['glory', 26]], ['low', ['cH', 14]]]) {
    await sb(page, (x) => { const { state } = window.__sb; state.hitstop = 0; state.fighters.forEach((f, i) => Object.assign(f, { action: 'idle', moveId: null, actionTick: 0, y: 0, vx: 0, x: x[i] })); state.timer = Math.max(state.timer, 2400); }, x); await go(page, 60);
    if (move) { await sb(page, ([moveId]) => { Object.assign(window.__sb.state.fighters[0], { action: 'attack', moveId, actionTick: 0 }); }, move); await go(page, move[1]); }
    await sb(page, () => { window.__sb.state.hitstop = 1000; }); await go(page, 2); await shot(page, `look-far-${a}-${name}-${what}`);
  }
  expect(errors).toEqual([]);
});
