import test from 'node:test';
import assert from 'node:assert/strict';
import { getChar } from '../../src/data/roster.js';
import { createArts } from '../../src/render/arts.js';
import { castOf } from '../../src/render/figures/cast.js';
import { createMotion } from '../../src/render/motion.js';
import { IN } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { newFight, place } from '../helpers/sim.js';

let sheets = 0; // the canvases made for the pictures
const paper = () => {
  const said = [], ctx = new Proxy({ canvas: { width: 844, height: 390 } }, { get: (t, k) => (k in t ? t[k] : (...a) => { said.push([k, ...a]); return k.startsWith('create') ? { addColorStop() {} } : undefined; }), set: (t, k, v) => { said.push([k, v]); return true; } });
  return { ctx, said };
};
globalThis.document = { createElement: () => { sheets += 1; return { getContext: () => paper().ctx }; } };

const VIEW = { scale: 0.5, offX: 10, offY: 20 };
// `who` does `bits` to San Giuseppe. At each tick from the blow: what is put on the canvas, how many units its foot is over the floor, and what he has in his hand.
function watch(who, bits, { side = 1, guard = false, calm = false, wood = false, ticks = 120 } = {}) {
  const s = place(newFight({ chars: side > 0 ? [who, 'giuseppe'] : ['giuseppe', who] }), 480, 578), one = side > 0 ? 0 : 1, arts = createArts({ calm: () => calm }), motion = createMotion(), seen = []; let hit = null; s.fighters[1 - one].wood = wood;
  step(s, [0, 0]); arts.draw(paper().ctx, VIEW, s, []); // what he may leave is painted here
  for (let i = 0; i < ticks; i++) {
    const keys = [0, 0]; keys[one] = i ? 0 : bits; keys[1 - one] = guard ? (side > 0 ? IN.RIGHT : IN.LEFT) : 0; step(s, keys);
    const was = JSON.stringify(s), cast = castOf(s, s.fighters, s.fighters.map((f) => motion.pose(s, f, getChar(f.charId)))), p = paper(), made = sheets; for (const e of s.events) arts.note(e, s); arts.draw(p.ctx, VIEW, s, cast);
    assert.equal(JSON.stringify(s), was, 'the drawing only reads'); assert.ok(p.said.flat().every((x) => typeof x !== 'number' || Number.isFinite(x)));
    if (s.events.some((e) => e.type === 'hit')) hit = i; else if (hit === null) assert.equal(p.said.filter(([k]) => k === 'drawImage').length, 0, 'nothing before the blow');
    if (hit !== null) seen.push({ stop: s.hitstop, tool: cast[one].tool?.prop, calls: p.said.length, made: sheets - made, action: s.fighters[one].action, put: p.said.filter(([k]) => k === 'drawImage').map((a) => ({ x: a[6] + a[8] / 2, up: -a[7] - a[9], wide: a[8], row: a[3] / a[5] })) });
  }
  return seen;
}

test('the fish in the face is one, and two, four, eight while the game stands still; then they fly, and in a second there is none', () => {
  for (const side of [1, -1]) {
    const seen = watch('gesu', IN.HEAVY, { side }), still = seen.filter((x) => x.stop > 0);
    assert.deepEqual([...new Set(still.map((x) => x.put.length))], [1, 2, 4, 8]); assert.equal(seen.findIndex((x) => !x.put.length), 62);
    assert.ok(seen.every((x) => x.put.every((p) => p.up > -25)), 'none goes through the floor'); assert.ok(Math.max(...seen.map((x) => x.calls)) <= 16);
    assert.ok(seen.every((x) => x.made === 0), 'nothing is painted at the blow');
  }
});
test('the load comes down on him, the anvil over the rest and first on the floor, and what stays in the hand is an empty sack', () => {
  for (const side of [1, -1]) {
    const seen = watch('asinello', IN.HEAVY, { side }), low = (x, row) => x.put.find((p) => p.wide === 46 && p.row === row)?.up; // not the dust
    assert.ok(seen.slice(0, 62).every((x) => x.put.length >= 5) && !seen[62].put.length); assert.ok(Math.max(...seen.map((x) => x.calls)) <= 24);
    const lands = (row) => seen.findIndex((x, i) => i > 9 && low(x, row) === low(seen[60], row)); for (const row of [1, 2, 3, 4]) assert.ok(lands(0) < lands(row), `${lands(0)}, ${lands(row)}`);
    assert.equal(seen[0].put[4].row, 0); assert.equal(seen[1].tool, 'emptied'); assert.ok(seen.every((x) => x.made === 0));
  }
});
test('what his teeth have taken is his when the other flies, until the end of the throw', () => {
  for (const side of [1, -1]) {
    const seen = watch('asinello', IN.LIGHT | IN.LOW_LIGHT, { side }), free = seen.filter((x) => x.stop === 0 && x.action === 'attack'); assert.ok(free.length > 20);
    assert.ok(seen.filter((x) => x.stop > 0).every((x) => x.put.length === 0 && x.calls > 10), 'the cloth is drawn tight'); assert.ok(free.every((x) => x.put.length === 1 && x.put[0].up > 60)); assert.ok(seen.filter((x) => x.action !== 'attack').every((x) => !x.calls));
  }
  assert.ok(watch('gesu', IN.LIGHT | IN.LOW_LIGHT).every((x) => !x.calls), 'nobody else has any');
  const carved = watch('asinello', IN.LIGHT | IN.LOW_LIGHT, { wood: true }); assert.ok(carved.length > 20 && carved.every((x) => !x.calls), 'nor is there any on the dummy of the lessons');
});
test('on a guard nothing comes out, and with less motion nothing goes on after the blow', () => {
  for (const who of ['gesu', 'asinello']) {
    const held = watch(who, IN.HEAVY, { guard: true }); assert.ok(held.length > 60 && held.every((x) => !x.calls && x.tool !== 'emptied'), who);
    const calm = watch(who, IN.HEAVY, { calm: true }); assert.ok(calm.every((x) => (x.put.length > 0) === (x.stop > 0)), who);
  }
});
