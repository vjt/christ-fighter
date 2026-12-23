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
async function begin(page, a, b, place, solid) {
  test.setTimeout(500_000); await page.setViewportSize({ width: 844, height: 390 }); await page.addInitScript(install);
  await changed(page, 'render/late.js', ["HOME[ids[1]] ?? 'stable'", `'${place}'`]);
  if (solid) await changed(page, 'figures/solid.js', ['cut = createCut();', 'cut = createCut(); globalThis.__scene = scene; globalThis.__sheet = sheet;'], ['lit = of; scene.light(of ?? undefined);', 'lit = of; globalThis.__of = of; scene.light(of ?? undefined);']);
  const { errors } = await boot(page, `p1=${a},p2=${b},cpu=off,seed=1,touch${solid ? ',figures=3d' : ''}`);
  await page.waitForFunction(() => window.__sb.artReady); await sb(page, () => window.__sb.look); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!');
  if (solid) await page.waitForFunction((n) => window.__sb.solid.count >= n, new Set([a, b]).size, { timeout: 90_000 });
  await page.waitForFunction((p) => (document.documentElement.dataset.place ?? 'stable') === p, place, { timeout: 60_000 });
  await press(page, 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 60_000 });
  if (solid) expect(await sb(page, () => window.__sb.solid.on)).toBe(true); await sb(page, () => window.__clock.hold());
  return errors;
}
// The lamp of the place, `k` of the way to the grey that is as bright as it is (1: a white lamp). The night of the place stays.
const lamp = (page, k) => sb(page, (part) => {
  const { lamp: { color }, night } = globalThis.__of ?? { lamp: { color: 0xffaa50 }, night: { sky: 0x9ba6c1, bounce: 0.35 } };
  const lin = [16, 8, 0].map((s) => ((color >> s) & 255) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)), grey = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  const to = lin.map((c) => c + (grey - c) * part).map((c) => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)));
  const hex = (to[0] << 16) | (to[1] << 8) | to[2]; globalThis.__scene.light({ lamp: { color: part ? hex : color }, night }); return hex.toString(16);
}, k);
const PLACES = [['workshop', 'bue', 'babbo'], ['stable', 'gesu', 'babbo'], ['golgotha', 'babbo', 'gesu'], ['grotto', 'bue', 'gesu'], ['pole', 'babbo', 'asinello']];
for (const [place, a, b] of PLACES) for (const solid of [true, false]) test(`lamplook ${solid ? 'solid' : 'painted'} ${place}`, async ({ page }) => {
  const errors = await begin(page, a, b, place, solid);
  await sb(page, () => { const { fighters } = window.__sb.state; fighters[0].x = 380; fighters[1].x = 620; }); await go(page, 60);
  await sb(page, () => { window.__sb.state.hitstop = 1000; }); const again = () => sb(page, () => { for (const t of [4000, 5000]) { window.__sb.state.tick = t; window.__clock.go(1); } }); await again(); // always the same tick: the fire of the lamps stands still
  if (!solid) await shot(page, `lamp-${place}-painted`);
  else for (const [name, k] of [['now', 0], ['half', 0.5], ['three', 0.75], ['white', 1]]) { console.log(place, name, await lamp(page, k)); await again(); await shot(page, `lamp-${place}-${name}`); }
  if (solid) { // the place without them
    await sb(page, () => { const { prototype: it } = CanvasRenderingContext2D, draw = it.drawImage; it.drawImage = function (im, ...at) { if (im !== globalThis.__sheet) draw.call(this, im, ...at); }; }); await again();
    await shot(page, `lamp-${place}-bare`);
  }
  expect(errors).toEqual([]);
});
