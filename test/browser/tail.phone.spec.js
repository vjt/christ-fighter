import { test, expect } from '@playwright/test';
import { T } from '../../src/data/strings.js';
import { boot, mapHere, press, sb, shot } from './helpers.js';

// Pictures only, not to land: the tail of La Madonna in a match, painted and in 3D, where the camera of the game is.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
test.skip(!process.env.TEST && !process.env.ONLY, 'only by name');
const IDS = ['babbo', 'gesu', 'giuseppe', 'asinello', 'bue', 'madonna'], PLACES = ['stable', 'pole', 'golgotha', 'workshop', 'grotto'], MOST = 12;

function install() { // as in rules.phone.spec.js: the frames come when they are asked for
  const real = window.requestAnimationFrame.bind(window), TICK = 1000 / 60 + 1e-7; let next = null, now = 0, held = false;
  window.requestAnimationFrame = (f) => { if (held) { next = f; return 0; } return real((t) => { now = t; f(t); }); };
  window.__clock = { hold: () => new Promise((done) => { held = true; const wait = () => (next ? done() : setTimeout(wait, 5)); wait(); }), go(n) { const f = next; next = null; now += n * TICK; f(now); return window.__sb.state.tick; } };
}
async function go(page, n) { for (let left = n; left > 0; left -= MOST) await sb(page, (k) => window.__clock.go(k), Math.min(MOST, left)); }
const keys = async (page, ...all) => { for (const k of all) await page.keyboard.down(k); for (const k of all) await page.keyboard.up(k); };
const look = (page) => sb(page, () => { const [f, o] = window.__sb.state.fighters; return { move: f.moveId, at: f.actionTick, charged: f.status.charged, other: o.action, hp: o.hp }; });
const changed = (page, file, from, to) => page.route(`**/${file}`, async (route) => { const r = await route.fetch(), js = await r.text(); if (!js.includes(from)) throw new Error(`${file} is another`); await route.fulfill({ response: r, body: js.replace(from, to) }); });

// A fight in 3D that goes on only when it is told, in the place that is asked for.
async function begin(page, a, b, place = null, painted = false) {
  test.setTimeout(400_000); await page.setViewportSize({ width: 844, height: 390 }); await page.addInitScript(install);
  await changed(page, 'figures/solid.js', 'cut = createCut();', 'cut = createCut(); globalThis.__scene = scene;');
  const { errors } = await boot(page, `p1=${a},p2=${b},cpu=off,seed=1,touch${painted ? '' : ',figures=3d'}`);
  await page.waitForFunction(() => window.__sb.artReady); await sb(page, () => window.__sb.look); if (place) await mapHere(page); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', ...(place ? [T.place, T.places[place]] : ['BOTTE!'])); // on the map, as who plays does
  if (!painted) await page.waitForFunction((n) => window.__sb.solid.count >= n, new Set([a, b]).size, { timeout: 90_000 });
  if (place) await page.waitForFunction((p) => (document.documentElement.dataset.place ?? 'stable') === p, place, { timeout: 60_000 });
  await press(page, 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 60_000 });
  if (!painted) expect(await sb(page, () => window.__sb.solid.on)).toBe(true);
  await sb(page, () => window.__clock.hold()); await sb(page, () => { for (const f of window.__sb.state.fighters) if ('used' in f.carisma) f.carisma.used = true; });
  const stand = async (x, y) => { await sb(page, ([x, y]) => { const { fighters, timer } = window.__sb.state; fighters[0].x = x; fighters[1].x = y; window.__sb.state.timer = Math.max(timer, 2400); }, [x, y]); await go(page, 48); };
  return { errors, stand, see: (name) => shot(page, `tail-${name}`) };
}

for (const place of ['stable', 'pole', 'golgotha']) for (const how of ['painted', 'solid']) test(`tail: ${place}, ${how}`, async ({ page }) => {
  const { errors, stand } = await begin(page, 'madonna', 'babbo', place, how === 'painted'), clip = { x: 122, y: 120, width: 500, height: 250 }, see = (name) => shot(page, `tail-${place}-${how}-${name}`, clip);
  await stand(480, 760); await see('still');
  await sb(page, () => { const { fighters: [f], } = window.__sb.state; Object.assign(f, { action: 'attack', moveId: 'K2', actionTick: 0, moveConnect: null }); }); await go(page, 15); await see('whip'); await go(page, 60);
  await stand(480, 760); await page.keyboard.down('KeyS'); await go(page, 20); await see('crouch'); await page.keyboard.up('KeyS'); expect(errors).toEqual([]);
});

// What the darker lower part of the tail comes from: the same frame with the shadows of the lamps and without, small and three times as sharp.
for (const dpr of [1, 3]) test.describe(`x${dpr}`, () => {
  test.use({ deviceScaleFactor: dpr });
  test(`tailcut: x${dpr}`, async ({ page }) => {
    const { errors, stand } = await begin(page, 'madonna', 'babbo', 'stable'), clip = { x: 122, y: 120, width: 500, height: 250 };
    const both = async (name) => { for (const on of [true, false]) { await sb(page, (v) => { window.__scene.shadow = v; }, on); await go(page, 1); await shot(page, `tailcut-x${dpr}-${name}-${on ? 'shadow' : 'none'}`, clip); } await sb(page, () => { window.__scene.shadow = true; }); };
    await stand(480, 760); await both('still'); await stand(480, 760); await page.keyboard.down('KeyS'); await go(page, 20); await both('crouch'); await page.keyboard.up('KeyS'); expect(errors).toEqual([]);
  });
});

// The second player in his colours, beside the first: painted and in 3D.
for (const how of ['painted', 'solid']) test(`tailtwo: ${how}`, async ({ page }) => {
  for (const place of ['stable']) { const { errors, stand } = await begin(page, 'madonna', 'madonna', place, how === 'painted'); await stand(400, 640); await shot(page, `tailtwo-${place}-${how}`, { x: 122, y: 60, width: 600, height: 310 }); expect(errors).toEqual([]); }
});
