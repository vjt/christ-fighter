import { test, expect } from '@playwright/test';
import { boot, press, sb, shot } from './helpers.js';

// Pictures only, not for main: the same tick of a fight under three lights of the night.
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
const night = (page, kind) => sb(page, (kind) => {
  const of = globalThis.__of ?? { lamp: { color: 0xffaa50 }, night: { sky: 0x8fa6d8, bounce: 0.35 } }, rgb = [16, 8, 0].map((s) => ((of.night.sky >> s) & 255) / 255);
  const lin = rgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)), light = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  const half = lin.map((c) => (c + light) / 2).map((c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)).reduce((n, c) => n * 256 + Math.round(c * 255), 0);
  const now = { ...of.night, ...(kind === 'half' ? { sky: half } : {}), ...(kind === 'floor' ? { bounce: of.night.bounce * 1.5 } : {}) }; globalThis.__scene.light({ lamp: of.lamp, night: now });
  return `${kind} sky ${now.sky.toString(16)} bounce ${now.bounce}`;
}, kind);
for (const [place, a, b] of [['stable', 'babbo', 'bue'], ['stable', 'asinello', 'bue'], ['golgotha', 'babbo', 'bue'], ['golgotha', 'asinello', 'bue'], ['pole', 'gesu', 'bue'], ['pole', 'bue', 'gesu']]) test(`nightlook ${place} ${a} ${b}`, async ({ page }) => {
  const errors = await begin(page, a, b, place);
  await sb(page, () => { const { fighters } = window.__sb.state; fighters[0].x = 380; fighters[1].x = 620; }); await go(page, 60);
  for (const kind of ['now', 'half', 'floor']) {
    console.log('NIGHT', place, a, b, await night(page, kind)); await sb(page, () => { window.__sb.state.hitstop = 1000; }); await go(page, 1); await shot(page, `look-night-${place}-${a}-${b}-${kind}`);
  }
  expect(errors).toEqual([]);
});
// Who fights his double, and who is of gold after a Trasfigurazione.
test('goldlook asinello', async ({ page }) => {
  const errors = await begin(page, 'asinello', 'asinello', 'stable');
  await sb(page, () => { const { fighters } = window.__sb.state; fighters[0].x = 380; fighters[1].x = 620; }); await go(page, 60); await shot(page, 'look-gold-asinello-double');
  await sb(page, () => { window.__sb.state.fighters[0].status.charged = 1; }); await go(page, 20); await shot(page, 'look-gold-asinello-gold'); expect(errors).toEqual([]);
});
