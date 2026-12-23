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
async function begin(page, a, b, place, solid, [x, y] = [380, 620]) {
  test.setTimeout(500_000); await page.setViewportSize({ width: 844, height: 390 }); await page.addInitScript(install);
  await changed(page, 'render/late.js', ["HOME[ids[1]] ?? 'stable'", `'${place}'`]);
  if (solid) {
    await changed(page, 'figures/solid.js', ['cut = createCut();', 'cut = createCut(); globalThis.__scene = scene; globalThis.__sheet = sheet;'], ['lit = of; scene.light(of ?? undefined);', 'lit = of; globalThis.__of = of ?? undefined; scene.light(of ?? undefined);']);
    await changed(page, 'figures/solid/scene.js', ['  let cast = [], triangles = 0', '  globalThis.__world = { spots, rim, sky: scene.children.find((o) => o.isHemisphereLight) };\n  let cast = [], triangles = 0']);
  }
  const { errors } = await boot(page, `p1=${a},p2=${b},cpu=off,seed=1,touch${solid ? ',figures=3d' : ''}`);
  await page.waitForFunction(() => window.__sb.artReady); await sb(page, () => window.__sb.look); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!');
  if (solid) await page.waitForFunction((n) => window.__sb.solid.count >= n, new Set([a, b]).size, { timeout: 90_000 });
  await page.waitForFunction((p) => (document.documentElement.dataset.place ?? 'stable') === p, place, { timeout: 60_000 });
  await press(page, 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 60_000 });
  if (solid) expect(await sb(page, () => window.__sb.solid.on)).toBe(true); await sb(page, () => window.__clock.hold());
  await sb(page, (at) => { const { fighters } = window.__sb.state; fighters[0].x = at[0]; fighters[1].x = at[1]; }, [x, y]); await go(page, 60); await sb(page, () => { window.__sb.state.hitstop = 1000; });
  return errors;
}
// One picture of the bodies under some of the lights, read from their own sheet: what is quite covered is a body, and what shines without any light (a halo) is not counted.
const read = (page, kinds) => sb(page, (all) => {
  const { spots, rim, sky } = globalThis.__world, lin = Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }), out = {}, copy = document.createElement('canvas');
  const picture = (kind) => {
    // `before`: the colours of the places as they were
    const id = document.documentElement.dataset.place ?? 'stable', was = { workshop: [0xcdb4a5, 0x8f9cc2], golgotha: [0xc4a398, 0x757f9a], grotto: [0xd6c3b4, 0x7e9cb2], pole: [0xd4bfb0, 0x9dc1bd] }[id], of = globalThis.__of;
    globalThis.__scene.light(kind === 'before' && was ? { lamp: { color: was[0] }, night: { sky: was[1], bounce: of.night.bounce } } : of); for (const s of spots) { s.intensity = 7.5; s.shadow.intensity = 1; } rim.intensity = 0.9; sky.intensity = 3.88; if (kind === 'more') { for (const s of spots) s.intensity *= 1.41; rim.intensity *= 1.41; sky.intensity *= 1.41; }
    const only = { lamp0: 1, lamp1: 1, rim: 1, sky: 1, floor: 1, albedo: 1, none: 1, open: 1 }[kind];
    if (only) {
      if (kind !== 'open') spots.forEach((s, i) => { if (kind !== `lamp${i}`) s.intensity = 0; }); else for (const s of spots) s.shadow.intensity = 0;
      if (kind !== 'rim') rim.intensity = 0;
      if (kind === 'albedo') { sky.color.set(0xffffff); sky.groundColor.set(0xffffff); sky.intensity = Math.PI; } else if (kind === 'sky') sky.groundColor.set(0); else if (kind === 'floor') sky.color.set(0); else sky.intensity = 0;
    }
    for (const t of [4000, 5000]) { window.__sb.state.tick = t; window.__clock.go(1); }
    const { width, height } = globalThis.__sheet; copy.width = width; copy.height = height; const g = copy.getContext('2d', { willReadFrequently: true }); g.drawImage(globalThis.__sheet, 0, 0); return g.getImageData(0, 0, width, height);
  };
  const none = picture('none').data, white = picture('albedo'), W = white.width, base = white.data, where = new Uint8Array(base.length / 4);
  for (let i = 0; i < where.length; i++) {
    const [r, g, b, a] = base.subarray(4 * i, 4 * i + 4); if (a < 255 || none[4 * i] + none[4 * i + 1] + none[4 * i + 2] > 6) continue;
    const most = Math.max(r, g, b), least = Math.min(r, g, b); where[i] = (i % W < W / 2 ? 1 : 2) + (most > 150 && most - least < 45 ? 2 : 0); // 3 and 4: the white of a cloth, a beard, a horn
  }
  const tops = [1e9, 1e9], lows = [0, 0], parts = {}; for (let i = 0; i < where.length; i++) if (where[i]) { const k = (where[i] + 1) % 2, row = Math.floor(i / W); tops[k] = Math.min(tops[k], row); lows[k] = Math.max(lows[k], row); }
  const part = (i) => { const k = (where[i] + 1) % 2; return k * 10 + Math.min(9, Math.floor(10 * (lows[k] - Math.floor(i / W)) / (lows[k] - tops[k] + 1))); };
  for (const kind of all) {
    const by = Array.from({ length: 20 }, () => [0, 0]); const { data } = picture(kind), sum = [0, 1, 2, 3, 4].map(() => ({ n: 0, r: 0, g: 0, b: 0, red: 0, full: 0 }));
    for (let i = 0; i < where.length; i++) if (where[i]) { const s = sum[where[i]], [r, g, b] = data.subarray(4 * i, 4 * i + 3); const q = by[part(i)]; q[0]++; q[1] += 0.2126 * lin[r] + 0.7152 * lin[g] + 0.0722 * lin[b]; s.n++; s.r += lin[r]; s.g += lin[g]; s.b += lin[b]; if (Math.max(r, g, b) >= 254) s.red++; if (Math.min(r, g, b) >= 254) s.full++; }
    out[kind] = sum.slice(1).map((s) => [s.n, +s.r.toFixed(1), +s.g.toFixed(1), +s.b.toFixed(1), s.red, s.full]); parts[kind] = by.map(([n, l]) => [n, +l.toFixed(2)]);
  }
  picture(all.includes('before') ? 'before' : all.length === 1 ? all[0] : 'all'); return { ...out, parts, tops, lows };
}, kinds);
const bare = (page) => sb(page, () => { globalThis.__sheet.style.visibility = 'hidden'; }); // the bodies are on a sheet of their own, over the place
const KINDS = ['all', 'albedo', 'lamp0', 'lamp1', 'open', 'rim', 'sky', 'floor'];
const PAIRS = [['bue', 'babbo'], ['gesu', 'asinello'], ['madonna', 'giuseppe']];
for (const [where, xs] of [['lamp', [380, 620]], ['start', [650, 950]]]) for (const pair of PAIRS) for (const [a, b] of [pair, pair.toReversed()]) for (const solid of [true, false]) test(`highlook ${where} ${solid ? 'solid' : 'painted'} ${a}`, async ({ page }) => {
  const errors = await begin(page, a, b, 'stable', solid, xs), name = `lamp-${where}-${a}`;
  if (solid) { console.log('MEASURE', JSON.stringify({ where, a, b, got: await read(page, KINDS) })); await shot(page, `${name}-now`); await bare(page); await shot(page, `${name}-empty`); }
  else { await sb(page, () => { for (const t of [4000, 5000]) { window.__sb.state.tick = t; window.__clock.go(1); } }); await shot(page, `${name}-painted`); }
  expect(errors).toEqual([]);
});
const again = (page) => sb(page, () => { for (const t of [4000, 5000]) { window.__sb.state.tick = t; window.__clock.go(1); } });
for (const place of ['workshop', 'stable', 'golgotha', 'grotto', 'pole']) for (const [a, b] of PAIRS) test(`tablelook ${place} ${a}`, async ({ page }) => {
  const errors = await begin(page, a, b, place, true);
  console.log('MEASURE', JSON.stringify({ place, a, b, got: await read(page, ['before', 'all', 'albedo']) })); expect(errors).toEqual([]);
});
for (const [place, a, b] of [['workshop', 'bue', 'babbo'], ['stable', 'gesu', 'babbo'], ['golgotha', 'babbo', 'gesu'], ['grotto', 'bue', 'gesu'], ['pole', 'babbo', 'asinello'], ['golgotha', 'madonna', 'gesu']]) test(`sheetlook ${place} ${a}`, async ({ page }) => {
  const errors = await begin(page, a, b, place, true), name = `lamp-${place}-${a}-${b}`;
  await read(page, ['before']); await shot(page, `${name}-before`); await sb(page, () => globalThis.__scene.light(globalThis.__of)); await again(page); await shot(page, `${name}-after`); expect(errors).toEqual([]);
});
for (const [w, xs] of [['lamp', [380, 620]], ['start', [650, 950]]]) for (const [a, b] of PAIRS) test(`filltable ${w} ${a}`, async ({ page }) => {
  const errors = await begin(page, a, b, 'stable', true, xs); console.log('MEASURE', JSON.stringify({ place: 'stable', where: w, a, b, got: await read(page, ['all', 'fill', 'more', 'albedo']) })); expect(errors).toEqual([]);
});
for (const [place, a, b] of [['workshop', 'bue', 'babbo'], ['stable', 'gesu', 'babbo'], ['golgotha', 'babbo', 'gesu'], ['grotto', 'bue', 'gesu'], ['pole', 'babbo', 'asinello'], ['golgotha', 'madonna', 'gesu']]) test(`fillsheet ${place} ${a}`, async ({ page }) => {
  const errors = await begin(page, a, b, place, true); for (const kind of ['fill', 'more']) { await read(page, [kind]); await shot(page, `lamp-${place}-${a}-${b}-${kind}`); } expect(errors).toEqual([]);
});
// The three whose colours are dark, each on both sides, and each against his double.
const DARK = [['bue', 'asinello'], ['asinello', 'giuseppe'], ['giuseppe', 'bue'], ['bue', 'bue'], ['asinello', 'asinello'], ['giuseppe', 'giuseppe']];
for (const place of ['stable', 'golgotha', 'pole']) for (const [w, xs] of [['lamp', [380, 620]], ['start', [650, 950]]]) for (const [a, b] of DARK) test(`painttable ${place} ${w} ${a} ${b}`, async ({ page }) => {
  const errors = await begin(page, a, b, place, true, xs); console.log('MEASURE', JSON.stringify({ place, where: w, a, b, got: await read(page, ['all', 'albedo']) })); expect(errors).toEqual([]);
});
for (const [w, xs] of [['lamp', [380, 620]], ['start', [650, 950]]]) for (const a of ['bue', 'asinello', 'giuseppe']) test(`paintdouble ${w} ${a}`, async ({ page }) => { const errors = await begin(page, a, a, 'stable', false, xs); await again(page); await shot(page, `lamp-${w}-${a}-${a}-painted`); expect(errors).toEqual([]); });
for (const place of ['stable', 'golgotha', 'pole']) for (const a of ['bue', 'asinello', 'giuseppe']) for (const solid of [true, false]) test(`${solid ? 'soliddoubles' : 'inkdoubles'} ${place} ${a}`, async ({ page }) => {
  const errors = await begin(page, a, a, place, solid); await again(page); await shot(page, `lamp-${place}-${a}-${solid ? 'solid' : 'painted'}`);
  if (solid && place === 'stable') { await sb(page, () => { window.__sb.state.fighters[0].status.charged = 1; window.__sb.state.hitstop = 0; }); await go(page, 20); await shot(page, `lamp-gold-${a}`); } expect(errors).toEqual([]);
});
