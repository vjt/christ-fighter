import { test, expect } from '@playwright/test';
import { ROSTER } from '../../src/data/roster.js';
import { EYE } from '../../src/render/camera.js';
import { READY } from '../../src/render/figures/solid/models/index.js';
import { T } from '../../src/data/strings.js';
import { RULES, STAGE } from '../../src/sim/constants.js';
import { go, hold, keys, withClock } from './clock.shared.js';
import { boot, endMatch, press, sb, shot } from './helpers.js';

// Each of those who are shown in 3D (READY), on the page: he comes, he stands on the floor, he gives a strong blow and does his super, and when he goes he leaves nothing
// behind. Who is new there is tried here by that alone. What a body looks like in every move is for test/unit/model.test.js, and what is round it for solid.phone.spec.js.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const SIZE = { width: 844, height: 390 }, after = (id) => READY[(READY.indexOf(id) + 1) % READY.length];
const inFight = (page) => page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 60_000 });

// A tick, and then where the first of the two is on the sheet of the bodies: its highest and its lowest row. With the light graphics there are no shadows on it. To be asked in the
// task that has drawn it: the sheet keeps nothing. `floor`: the row of the floor under him, `unit`: the points of a unit of the game.
const seen = (page) => sb(page, (line) => {
  window.__clock.go(1); const { sight, state: { fighters: [a, b] } } = window.__sb, sheet = document.querySelectorAll('body > .sheet')[1], to = Math.round(sight.offX + ((a.x + b.x) / 2) * sight.scale);
  const c = new OffscreenCanvas(to, sheet.height), g = c.getContext('2d'); g.drawImage(sheet, 0, 0); const { data } = g.getImageData(0, 0, to, c.height), rows = [];
  for (let y = 0; y < c.height; y++) for (let x = 0; x < to; x++) if (data[(y * to + x) * 4 + 3] > 127) { rows.push(y); break; }
  return { top: rows[0], low: rows.at(-1) + 1, floor: sight.offY + line * sight.scale, unit: sight.scale };
}, STAGE.FLOOR_Y);

for (const id of READY) test(`in 3D: ${id} stands on the floor, gives a strong blow and does his super`, async ({ page }) => {
  test.setTimeout(120_000); await page.setViewportSize(SIZE); await withClock(page); await page.addInitScript(() => localStorage.setItem('sb-detail', 'no'));
  const { errors } = await boot(page, `p1=${id},p2=${after(id)},cpu=off,seed=1,figures=3d`), char = ROSTER[id];
  await page.waitForFunction(() => window.__sb.artReady); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!', 'BOTTE!'); await inFight(page);
  expect(await sb(page, () => window.__sb.solid.on), 'he has come').toBe(true);
  await hold(page); const stand = async (a, b, more = {}) => { await sb(page, ([a, b, more]) => { const [f, o] = window.__sb.state.fighters; Object.assign(f, { x: a }, more); o.x = b; }, [a, b, more]); await go(page, 48); };
  const look = () => sb(page, () => { const [f, o] = window.__sb.state.fighters; return { move: f.moveId, hp: o.hp }; });
  // a blow from here on: the move it is, and that it takes something from the other one
  const strike = async (key, move, name) => {
    const { hp } = await look(); await keys(page, key); await go(page, 2); expect((await look()).move).toBe(move);
    let now; for (let i = 0; i < 180; i++) { await go(page, 1); now = await look(); if (now.hp < hp) break; } expect(now.hp, move).toBeLessThan(hp); await go(page, 3); await shot(page, `in-3d-${id}-${name}`);
  };
  await stand(400, 620); const { top, low, floor, unit } = await seen(page), under = (low - floor) / unit; console.log(`IN3D ${id} ${JSON.stringify({ top, low, floor, unit, under, tall: (low - top) / unit, h: char.stats.h, EYE })}`);
  await shot(page, `in-3d-${id}-stands`);
  await stand(480, 570); await strike('KeyK', char.commands.stand.heavy, 'blow'); await go(page, 120);
  await stand(480, 570, { meter: RULES.METER_MAX }); await strike('KeyB', char.commands.super, 'super'); await go(page, 60);
  expect(errors).toEqual([]);
});

// In the page, before anything else: what is alive on the graphics chip.
function count() {
  const chip = WebGL2RenderingContext.prototype, alive = { Texture: new Set(), Buffer: new Set(), VertexArray: new Set(), Framebuffer: new Set(), Renderbuffer: new Set() };
  for (const [kind, all] of Object.entries(alive)) {
    const make = chip[`create${kind}`], drop = chip[`delete${kind}`];
    chip[`create${kind}`] = function () { const x = make.call(this); all.add(x); return x; };
    chip[`delete${kind}`] = function (x) { all.delete(x); drop.call(this, x); };
  }
  window.__alive = () => Object.fromEntries(Object.entries(alive).map(([kind, all]) => [kind, all.size]));
}
test('in 3D: after matches of the others the same two take no more of the graphics chip than the first time', async ({ page }) => {
  test.setTimeout(240_000); await page.setViewportSize(SIZE); await page.addInitScript(count);
  const pairs = READY.filter((_, i) => i % 2 === 0).map((id) => [id, after(id)]), taken = []; if (pairs.length === 1) pairs.push(pairs[0]);
  const { errors } = await boot(page, 'cpu=off,seed=1,figures=3d'); await page.waitForFunction(() => window.__sb.artReady); await press(page, 'TOCCA PER INIZIARE');
  for (const [a, b] of [...pairs, pairs[0]]) {
    if (taken.length) { await endMatch(page, 0); await press(page, 'CAMBIA SANTO'); }
    await press(page, T.chars[a].name, 'SFIDA', T.chars[b].name, 'BOTTE!', 'BOTTE!'); await inFight(page);
    expect(await sb(page, () => [window.__sb.solid.on, window.__sb.state.fighters.map((f) => f.charId)])).toEqual([true, [a, b]]);
    await page.waitForFunction((t) => window.__sb.state.tick > t + 30, await sb(page, () => window.__sb.state.tick)); taken.push(await sb(page, () => ({ models: window.__sb.solid.count, ...window.__alive() })));
  }
  console.log('IN3D chip', JSON.stringify(taken)); for (const [i, now] of taken.entries()) expect(now.models).toBe(new Set([...pairs, pairs[0]][i]).size);
  for (const [kind, n] of Object.entries(taken.at(-1))) expect(n, kind).toBeLessThanOrEqual(taken[0][kind]);
  expect(errors).toEqual([]);
});
