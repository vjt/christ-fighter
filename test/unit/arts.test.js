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
// `who` does `bits` to San Giuseppe. At each tick from the blow: what is put on the canvas, how many units its foot is over the floor.
function watch(who, bits, { side = 1, guard = false, calm = false, ticks = 120 } = {}) {
  const s = place(newFight({ chars: side > 0 ? [who, 'giuseppe'] : ['giuseppe', who] }), 480, 578), one = side > 0 ? 0 : 1, arts = createArts({ calm: () => calm }), motion = createMotion(), seen = []; let hit = null;
  step(s, [0, 0]); arts.draw(paper().ctx, VIEW, s, []); // what he may leave is painted here
  for (let i = 0; i < ticks; i++) {
    const keys = [0, 0]; keys[one] = i ? 0 : bits; keys[1 - one] = guard ? (side > 0 ? IN.RIGHT : IN.LEFT) : 0; step(s, keys);
    const was = JSON.stringify(s), cast = castOf(s, s.fighters, s.fighters.map((f) => motion.pose(s, f, getChar(f.charId)))), p = paper(), made = sheets; for (const e of s.events) arts.note(e, s); arts.draw(p.ctx, VIEW, s, cast);
    assert.equal(JSON.stringify(s), was, 'the drawing only reads'); assert.ok(p.said.flat().every((x) => typeof x !== 'number' || Number.isFinite(x)));
    if (s.events.some((e) => e.type === 'hit')) hit = i; else if (hit === null) assert.equal(p.said.filter(([k]) => k === 'drawImage').length, 0, 'nothing before the blow');
    if (hit !== null) seen.push({ stop: s.hitstop, calls: p.said.length, made: sheets - made, action: s.fighters[one].action, put: p.said.filter(([k]) => k === 'drawImage').map((a) => ({ x: a[6] + a[8] / 2, up: -a[7] - a[9] })) });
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
test('what his teeth have taken is his when the other flies, until the end of the throw', () => {
  for (const side of [1, -1]) {
    const seen = watch('asinello', IN.LIGHT | IN.LOW_LIGHT, { side }), free = seen.filter((x) => x.stop === 0 && x.action === 'attack'); assert.ok(free.length > 20);
    assert.ok(seen.filter((x) => x.stop > 0).every((x) => x.put.length === 0 && x.calls > 10), 'the cloth is drawn tight'); assert.ok(free.every((x) => x.put.length === 1 && x.put[0].up > 60)); assert.ok(seen.filter((x) => x.action !== 'attack').every((x) => !x.calls));
  }
  assert.ok(watch('gesu', IN.LIGHT | IN.LOW_LIGHT).every((x) => !x.calls), 'nobody else has any');
});
test('on a guard nothing comes out, and with less motion nothing goes on after the blow', () => {
  for (const who of ['gesu']) {
    const held = watch(who, IN.HEAVY, { guard: true }); assert.ok(held.length > 60 && held.every((x) => !x.calls), who);
    const calm = watch(who, IN.HEAVY, { calm: true }); assert.ok(calm.every((x) => (x.put.length > 0) === (x.stop > 0)), who);
  }
});
