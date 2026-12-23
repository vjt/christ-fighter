import { test, expect } from '@playwright/test';
import { FATALITIES } from '../../src/data/fatalities.js';
import { ROSTER } from '../../src/data/roster.js';
import { READY } from '../../src/render/figures/solid/models/index.js';
import { T } from '../../src/data/strings.js';
import { RULES, STAGE } from '../../src/sim/constants.js';
import { findFatality } from '../../src/sim/finish.js';
import { go, hold, keys, MOST, withClock } from './clock.shared.js';
import { boot, endMatch, press, sb, shot } from './helpers.js';

// Each of those who are shown in 3D (READY), on the page: he comes, he stands on the floor, he gives a strong blow and does his super, and when he goes he leaves nothing
// behind. Who is new there is tried here by that alone. What a body looks like in every move is for test/unit/model.test.js, and what is round it for solid.phone.spec.js.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
const SIZE = { width: 844, height: 390 }, after = (id) => READY[(READY.indexOf(id) + 1) % READY.length];
const inFight = (page) => page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 60_000 });

// A tick, and then how far under the line of the floor the first of the two goes on the sheet of the bodies, in units of the game. With the light graphics there are no shadows on it.
// Asked in the task that has drawn it: the sheet keeps nothing.
const lowest = (page) => sb(page, (line) => {
  window.__clock.go(1); const { sight, state: { fighters: [a, b] } } = window.__sb, sheet = document.querySelectorAll('body > .sheet')[1], wide = Math.round(sight.offX + ((a.x + b.x) / 2) * sight.scale);
  const g = new OffscreenCanvas(wide, sheet.height).getContext('2d'); g.drawImage(sheet, 0, 0); const { data } = g.getImageData(0, 0, wide, sheet.height);
  let i = data.length - 1; while (i > 0 && data[i] < 128) i -= 4;
  return (Math.floor(i / 4 / wide) + 1 - sight.offY) / sight.scale - line;
}, STAGE.FLOOR_Y);
const DEEP = 5; // the line is where the middle of him stands: a foot 30 cm nearer to us is that much lower on the screen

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
  await stand(400, 620); const under = await lowest(page); await shot(page, `in-3d-${id}-stands`); expect(under, 'he hangs in the air').toBeGreaterThanOrEqual(0); expect(under, 'he is in the floor').toBeLessThan(DEEP);
  await stand(480, 570); await strike('KeyK', char.commands.stand.heavy, 'blow'); await go(page, 120);
  await stand(480, 570, { meter: RULES.METER_MAX }); await strike('KeyB', char.commands.super, 'super'); await go(page, 60);
  expect(errors).toEqual([]);
});

// In the page, before anything else: what is alive on the graphics chip.
function count() {
  const chip = WebGL2RenderingContext.prototype, alive = { Texture: new Set(), Buffer: new Set(), VertexArray: new Set(), Framebuffer: new Set(), Renderbuffer: new Set(), Program: new Set() };
  for (const [kind, all] of Object.entries(alive)) {
    const make = chip[`create${kind}`], drop = chip[`delete${kind}`];
    chip[`create${kind}`] = function () { const x = make.call(this); all.add(x); return x; };
    chip[`delete${kind}`] = function (x) { all.delete(x); drop.call(this, x); };
  }
  window.__alive = () => Object.fromEntries(Object.entries(alive).map(([kind, all]) => [kind, all.size]));
}
// Each who has a file, and the others who stand on two legs with the body of Babbo until theirs is there: what counts on the chip is what they hold and do, not their shape.
const BORROWED = ['gesu', 'giuseppe', 'asinello', 'bue'].filter((id) => !READY.includes(id)), IN_3D = [...READY, ...BORROWED];
const borrow = (page) => page.route('**/solid/models/index.js', async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, body: `${await r.text()}\nfor (const id of ${JSON.stringify(BORROWED)}) { MODELS[id] = babbo; READY.push(id); }\n` }); });
test('in 3D: after matches of the others the same two take no more of the graphics chip than the first time', async ({ page }) => {
  test.setTimeout(240_000); await page.setViewportSize(SIZE); await page.addInitScript(count); await borrow(page);
  const pairs = IN_3D.filter((_, i) => i % 2 === 0).map((id, i) => [id, IN_3D[(2 * i + 1) % IN_3D.length]]), taken = []; // among them one with tools, after two who have none
  const { errors } = await boot(page, 'cpu=off,seed=1,figures=3d'); await page.waitForFunction(() => window.__sb.artReady); await press(page, 'TOCCA PER INIZIARE');
  for (const [a, b] of [...pairs, pairs[0]]) {
    if (taken.length) { await endMatch(page, 0); await press(page, 'CAMBIA SANTO'); }
    await press(page, T.chars[a].name, 'SFIDA', T.chars[b].name, 'BOTTE!', 'BOTTE!'); await inFight(page);
    expect(await sb(page, () => [window.__sb.solid.on, window.__sb.state.fighters.map((f) => f.charId)])).toEqual([true, [a, b]]);
    await page.waitForFunction((t) => window.__sb.state.tick > t + 30, await sb(page, () => window.__sb.state.tick)); taken.push(await sb(page, () => ({ models: window.__sb.solid.count, ...window.__alive() })));
  }
  for (const [i, now] of taken.entries()) expect(now.models).toBe(new Set([...pairs, pairs[0]][i]).size);
  for (const [kind, n] of Object.entries(taken.at(-1))) expect(n, kind).toBeLessThanOrEqual(taken[0][kind]);
  expect(errors).toEqual([]);
});

// What a match may show of the two is on the graphics chip before its first tick: the tools of his moves, a halo, his doubles, his body cut at the floor
// (solid/scene.js, rehearse). After that tick the chip is made nothing: a shader made in a tick is a frame that is lost.
for (const row of FATALITIES.filter((r) => IN_3D.includes(r.performer))) {
  const id = row.performer, other = IN_3D.find((o) => o !== id && findFatality(id, o) === row); if (!other) continue; // on whom he does this one
  test(`in 3D: after the first tick of a match the graphics chip is made nothing: ${id} with all he holds, his doubles, in gold, and ${row.id} on ${other}`, async ({ page }) => {
    test.setTimeout(240_000); await page.setViewportSize(SIZE); await withClock(page); await page.addInitScript(count); await borrow(page);
    const { errors } = await boot(page, `p1=${id},p2=${other},cpu=off,seed=1,figures=3d`), char = ROSTER[id], now = () => sb(page, () => { const { state: s, screen } = window.__sb; return { screen, tick: s.tick, phase: s.phase, at: s.phaseTicks, fatality: s.result?.fatality }; });
    await page.waitForFunction(() => window.__sb.artReady); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!'); await expect(page.locator('.guide')).toBeVisible(); await hold(page); await press(page, 'BOTTE!'); // no frame comes by itself from here on
    for (let i = 0; i < 3000 && (await now()).tick < 1; i++) { await go(page, 1); await page.waitForTimeout(10); } // the models come in their own time
    expect(await now()).toMatchObject({ screen: 'fight', tick: 1 }); expect(await sb(page, () => window.__sb.solid.on), 'both have come').toBe(true); const first = await sb(page, () => window.__alive()), same = async (what) => expect(await sb(page, () => window.__alive()), what).toEqual(first);
    const until = async (phase, most) => { for (let t = 0; t < most && (await now()).phase !== phase; t += MOST) await go(page, MOST); expect((await now()).phase).toBe(phase); };
    const does = (more, both = {}) => sb(page, ([more, both]) => { const { state } = window.__sb, [f, o] = state.fighters; Object.assign(f, { x: 480, y: 0, vx: 0, vy: 0, facing: 1, moveConnect: null }, more); Object.assign(o, { x: 570, y: 0, vx: 0, vy: 0 }); Object.assign(state, both); }, [more, both]);
    await until('fight', 200); await same('the first round is called');
    for (const [move, m] of Object.entries(char.moves).filter(([, x]) => x.prop || x.doubles)) { await does({ action: 'attack', moveId: move, actionTick: 0, y: m.air ? 90 : 0 }); await go(page, m.startup + 24); await same(move); await go(page, 120); }
    await does({ action: 'idle', moveId: null }, { doubles: [{ owner: 0, dx: 120, life: 60 }, { owner: 0, dx: -120, life: 60 }, { owner: 1, dx: 120, life: 60 }] }); await go(page, 24); await same('doubles of both'); await go(page, 60);
    await sb(page, () => { window.__sb.state.fighters[0].status.charged = 60; }); await go(page, 24); await same('in gold'); await go(page, 60);
    // the last blow of the match, the three beats, and the scene to its end. Gesù rises from the first blow that fells him: he takes two
    const fells = async () => { await does({ action: 'idle', moveId: null }, { wins: [RULES.ROUNDS_TO_WIN - 1, 0] }); await sb(page, () => { window.__sb.state.fighters[1].hp = 1; }); await keys(page, 'KeyK'); for (let t = 0; t < 360 && (await now()).phase !== 'finish'; t += MOST) await go(page, MOST); };
    await fells(); if ((await now()).phase !== 'finish') { await same('he rises'); await fells(); }
    expect((await now()).phase).toBe('finish'); await same('he is down');
    for (const beat of RULES.FINISH_BEATS) { await go(page, beat - (await now()).at); await page.keyboard.down('KeyK'); await go(page, 2); await page.keyboard.up('KeyK'); }
    await until('matchEnd', RULES.FATALITY_TICKS + 2 * MOST); expect((await now()).fatality).toBe(row.id); await same(row.id); await go(page, 100); await same(`${row.id}, its last picture`);
    expect((await now()).screen).toBe('fight'); expect(errors).toEqual([]);
  });
}
