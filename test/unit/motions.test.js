import test from 'node:test';
import assert from 'node:assert/strict';
import { getChar, ROSTER } from '../../src/data/roster.js';
import { toward, withMotions } from '../../src/input/motions.js';
import { createOptions } from '../../src/app/options.js';
import { IN } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { newFight, place } from '../helpers/sim.js';

const { LIGHT, HEAVY, LOW_LIGHT, LOW_HEAVY, SPECIAL, SW_UP, SW_LEFT, SW_RIGHT } = IN;
// Written for who looks to the right: 6 forward, 4 back, 2 down, 8 up, 5 nothing, as on the keys of a telephone turned over. `dirs`: [direction, ticks]
const KEYS = { 5: 0, 6: IN.RIGHT, 4: IN.LEFT, 2: IN.DOWN, 8: IN.UP, 3: IN.DOWN | IN.RIGHT, 1: IN.DOWN | IN.LEFT, 9: IN.UP | IN.RIGHT };
const swap = (bits) => (bits & ~(IN.LEFT | IN.RIGHT | SW_LEFT | SW_RIGHT)) | (bits & IN.LEFT ? IN.RIGHT : 0) | (bits & IN.RIGHT ? IN.LEFT : 0) | (bits & SW_LEFT ? SW_RIGHT : 0) | (bits & SW_RIGHT ? SW_LEFT : 0);
// What goes out on the tick of the button, which is the last of the ticks.
function word(dirs, button, { side = 1, ...eyes } = {}) {
  const ticks = dirs.flatMap(([d, n]) => Array(n).fill(side > 0 ? KEYS[d] : swap(KEYS[d]))); let i = 0;
  const source = withMotions({ poll: () => ({ held: ticks[i], pulses: ++i === ticks.length ? button : 0 }) }, { sees: () => side, ...eyes });
  let out; for (const _ of ticks) out = source.poll(0);
  return side > 0 ? out : { held: swap(out.held), pulses: swap(out.pulses) };
}
const N = SPECIAL, U = SPECIAL | SW_UP, F = SPECIAL | SW_RIGHT, B = SPECIAL | SW_LEFT;
const same = (dirs, button, why, o) => assert.equal(word(dirs, button, o).pulses, button, why);

for (const side of [1, -1]) test(`the four motions, looking ${side > 0 ? 'right' : 'left'}`, () => {
  const o = { side };
  for (const quarter of [[[2, 4], [3, 3], [6, 3]], [[2, 4], [6, 3]], [[2, 4], [5, 3], [6, 3]], [[2, 40], [3, 8], [6, 9]], [[5, 9], [2, 2], [3, 2], [6, 2], [5, 3]]]) {
    for (const b of [LIGHT, HEAVY]) assert.deepEqual(word(quarter, b, o), { held: 0, pulses: N | b }, JSON.stringify(quarter));
    for (const b of [LOW_LIGHT, LOW_HEAVY]) assert.equal(word(quarter, b, o).pulses, U | b, JSON.stringify(quarter));
  }
  for (const away of [[[2, 4], [1, 3], [4, 3]], [[2, 4], [4, 3]]]) for (const b of [LIGHT, HEAVY, LOW_LIGHT, LOW_HEAVY]) assert.equal(word(away, b, o).pulses, B | b, JSON.stringify(away));
  for (const tap of [[[5, 9], [4, 4], [6, 3]], [[5, 9], [4, 8], [5, 8], [6, 9]]]) for (const b of [LIGHT, HEAVY]) assert.equal(word(tap, b, o).pulses, F | b, JSON.stringify(tap));
});
test('one tick too slow and it is the blow of the button', () => {
  same([[2, 4], [3, 3], [6, 10]], LIGHT, 'the button'); same([[2, 4], [3, 9], [6, 3]], LIGHT, 'the diagonal'); same([[2, 4], [5, 9], [6, 3]], LIGHT, 'the thumb in the air');
  same([[5, 3], [4, 9], [6, 3]], LIGHT, 'back is no tap'); same([[5, 3], [4, 4], [5, 9], [6, 3]], LIGHT); same([[5, 3], [4, 4], [6, 10]], LIGHT);
});
test('what is no motion', () => {
  same([[1, 60], [6, 4]], LIGHT, 'guards crouched, then walks in'); same([[4, 60], [6, 4]], LIGHT, 'guards standing, then walks in'); same([[1, 60], [4, 2], [6, 4]], LIGHT, 'stands up in the guard, then walks in');
  same([[3, 60], [6, 4]], LIGHT, 'gets up walking'); same([[6, 60]], LIGHT, 'walks'); same([[2, 60]], LIGHT, 'crouches'); same([[5, 9], [4, 4], [6, 3]], LOW_LIGHT, 'a tap back has no kick');
  same([[2, 4], [3, 4]], LIGHT, 'forward is not there yet');
});
test('up, anywhere, and it is over; in the air and out of the fight nothing is read', () => {
  same([[2, 4], [9, 2], [6, 3]], LIGHT); same([[2, 4], [3, 2], [6, 2], [9, 2]], LIGHT); same([[2, 4], [8, 1], [2, 1], [5, 1]], LIGHT);
  same([[2, 4], [6, 3]], LIGHT, 'in the air', { sees: () => 0 });
});
test('one motion, one blow; two buttons at once are left as they are; off is off', () => {
  const dirs = [KEYS[2], KEYS[2], KEYS[6], KEYS[6], KEYS[6]], out = []; let i = 0;
  const s = withMotions({ poll: () => ({ held: dirs[i++], pulses: i > 3 ? LIGHT : 0 }) }, { sees: () => 1 }); for (const _ of dirs) out.push(s.poll(0).pulses);
  assert.deepEqual(out, [0, 0, 0, N | LIGHT, LIGHT]);
  same([[2, 4], [6, 3]], LIGHT | LOW_LIGHT); same([[2, 4], [6, 3]], LIGHT | IN.SUPER); same([[2, 4], [6, 3]], SPECIAL); same([[2, 4], [6, 3]], LIGHT, 'off', { wanted: () => false });
});
test('after a pause nothing is left of it', () => {
  let r = { held: KEYS[2], pulses: 0 }, off = 0; const s = withMotions({ poll: () => r, releaseAll: () => { off++; } }, { sees: () => 1 });
  s.poll(0); s.releaseAll(); r = { held: KEYS[6], pulses: LIGHT }; assert.equal(s.poll(0).pulses, LIGHT); assert.equal(off, 1);
});
test('every special of the six comes out, on both sides, and it is the one that the special button gives', () => {
  const HOW = { n: [[[2, 3], [3, 2], [6, 2]], LIGHT], u: [[[2, 3], [3, 2], [6, 2]], LOW_HEAVY], f: [[[5, 3], [4, 3], [6, 2]], HEAVY], b: [[[2, 3], [1, 2], [4, 2]], LOW_LIGHT] };
  for (const id of Object.keys(ROSTER)) for (const side of [1, -1]) for (const [slot, [dirs, button]] of Object.entries(HOW)) {
    const s = place(newFight({ chars: [id, 'babbo'] }), side > 0 ? 300 : 700, side > 0 ? 700 : 300), [f] = s.fighters; step(s, [0, 0]);
    const ticks = dirs.flatMap(([d, n]) => Array(n).fill(side > 0 ? KEYS[d] : swap(KEYS[d]))); let i = 0;
    const src = withMotions({ poll: () => ({ held: ticks[i], pulses: ++i === ticks.length ? button : 0 }) }, { sees: () => side });
    for (const _ of ticks) { const { held, pulses } = src.poll(0); step(s, [held | pulses, 0]); }
    const { special } = getChar(id).commands;
    assert.equal(f.moveId, special[slot] ?? special.u, `${id}, ${slot}, ${side}`);
  }
});
// Fighter 0 stands near the other one, his directions and his buttons go through the motions as in the page, and the match runs. `ticks`: [direction, ticks, button on the last of them]
function play(s, ticks, theirs = () => 0) {
  const list = ticks.flatMap(([d, n, b = 0]) => Array.from({ length: n }, (_, i) => [KEYS[d], i === n - 1 ? b : 0])), events = []; let i = 0;
  const src = withMotions({ poll: () => ({ held: list[i][0], pulses: list[i++][1] }) }, { sees: () => toward(s) });
  for (const _ of list) { const { held, pulses } = src.poll(0); step(s, [held | pulses, theirs(i)]); events.push(...s.events); }
  return events;
}
test('who stands up in his guard and is taken gets free with the two quick buttons, however he stood up', () => {
  for (const [side, ...up] of [[4, [2, 3], [1, 2]], [6, [2, 3], [3, 2]], [5, [5, 5]]]) for (const gap of [1, 2, 3]) { // the hands come while his thumb is still on its way
    const s = place(newFight({ chars: ['babbo', 'giuseppe'] }), 500, 610), events = play(s, [...up, [side, 4, LIGHT], [side, gap, LOW_LIGHT], [5, 30]], (t) => (t === 1 ? LIGHT | LOW_LIGHT : 0));
    assert.ok(events.some((e) => e.type === 'held'), 'he is taken'); assert.ok(events.some((e) => e.type === 'letGo'), `${JSON.stringify(up)}, ${gap} ticks apart`);
  }
});
test('who reels from a combo breaks it with the strong button, whatever his thumb has just done', () => {
  for (const turn of [[[2, 3], [1, 2], [4, 3, HEAVY]], [[2, 3], [3, 2], [6, 3, HEAVY]]]) {
    const s = place(newFight({ chars: ['babbo', 'giuseppe'] }), 500, 610); Object.assign(s.fighters[0], { action: 'hitstun', stun: 30, comboHits: 2, hitKind: 'normal', hitHeight: 'high', meter: 900 });
    assert.ok(play(s, [...turn, [5, 3]]).some((e) => e.type === 'breaker'), JSON.stringify(turn));
  }
});
test('a motion for a projectile, while his own is still flying, is the blow of its button and not nothing', () => {
  const flew = []; for (const id of Object.keys(ROSTER)) {
    const { commands: { special }, moves } = getChar(id); if (!moves[special.n].projectile) continue;
    const quarter = [[2, 3], [3, 2], [6, 2, LIGHT], [5, 3]], swings = (s) => play(s, quarter).filter((e) => e.type === 'swing' && e.idx === 0).map((e) => e.move);
    const free = place(newFight({ chars: [id, 'bue'] }), 200, 900); assert.deepEqual(swings(free), [special.n], `${id}: the special alone`);
    const busy = place(newFight({ chars: [id, 'bue'] }), 200, 1100); step(busy, [SPECIAL, 0]); for (let t = 0; t < 200 && !(busy.projectiles.length && busy.fighters[0].action === 'idle'); t++) step(busy, [0, 0]);
    const did = swings(busy), flies = busy.projectiles.some((p) => p.owner === 0); if (flies) flew.push(id); // a hammer is on the ground before he has done the motion: he throws another
    assert.deepEqual(did, [flies ? getChar(id).commands.stand.light : special.n], id);
  }
  assert.deepEqual(flew.sort(), ['babbo', 'germano', 'gesu', 'madonna', 'mario', 'padrepio']);
});
test('a choice is kept on the device, and lives without one', () => {
  const kept = {}, store = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } };
  const o = createOptions(store); assert.equal(o.get('arrows'), true); assert.equal(o.toggle('arrows'), false); assert.equal(createOptions(store).get('arrows'), false);
  const broken = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } };
  for (const st of [null, broken]) { const p = createOptions(st); assert.equal(p.get('arrows'), true); assert.equal(p.toggle('arrows'), false); assert.equal(p.get('arrows'), false); }
});
