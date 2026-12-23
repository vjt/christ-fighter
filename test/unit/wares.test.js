import test from 'node:test';
import assert from 'node:assert/strict';
import { getChar } from '../../src/data/roster.js';
import { IN } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { castOf } from '../../src/render/figures/cast.js';
import { createMotion } from '../../src/render/motion.js';
import { createWares } from '../../src/render/wares.js';
import { newFight, place } from '../helpers/sim.js';

// A canvas that writes down the pictures it is given and the rectangles: which of the sheet, and where the middle is.
function paper() {
  const said = [], grad = { addColorStop() {} }; let at = [0, 0]; const kept = [];
  const own = { save: () => kept.push(at), restore: () => { at = kept.pop(); }, translate: (x, y) => { at = [at[0] + x, at[1] + y]; }, transform: (a, b, c, d, x, y) => { at = [at[0] + x, at[1] + y]; }, drawImage: (...a) => said.push({ kind: a.length === 9 ? 'thing' : 'puff', cell: Math.round(a[1] / a[3]), at }), fillRect: () => said.push({ kind: 'chip', at }) };
  return { said, ctx: new Proxy({ canvas: { width: 844, height: 390 } }, { get: (t, k) => own[k] ?? t[k] ?? ((...a) => (k.startsWith('create') ? grad : undefined)), set: (t, k, v) => { t[k] = v; return true; } }) };
}
globalThis.document ??= { createElement: () => ({ getContext: () => paper().ctx }) };
const VIEW = { scale: 1, offX: 0, offY: 0 };
// The strong blows of the first one, a hundred ticks each: what was drawn on every tick of each.
function blows(chars, n, { guard = false, apart = 100, calm = false, wares = createWares({ calm: () => calm }) } = {}) {
  const s = place(newFight({ chars }), 400, 400 + apart), motion = createMotion(), all = []; s.fighters[1].hp = 1e6;
  for (let k = 0; k < n; k++) {
    const ticks = []; s.fighters[1].x = s.fighters[0].x + apart;
    for (let i = 0; i < 100; i++) {
      step(s, [i ? 0 : IN.HEAVY, guard ? IN.RIGHT : 0]); for (const e of s.events) wares.note(e, s);
      const { ctx, said } = paper(), was = JSON.stringify(s); wares.draw(ctx, VIEW, s, castOf(s, s.fighters, s.fighters.map((f) => motion.pose(s, f, getChar(f.charId))))); assert.equal(JSON.stringify(s), was, 'the drawing only reads');
      ticks.push(said);
    }
    all.push(ticks);
  }
  return all;
}
const cells = (ticks) => [...new Set(ticks.flat().filter((x) => x.kind === 'thing').map((x) => x.cell))], count = (ticks, kind) => Math.max(...ticks.map((said) => said.filter((x) => x.kind === kind).length));

test('out of the sack comes a present at each strong blow, also in the air of nobody: a train, a panettone, coal, and the train again; it falls on the floor and it is gone before the next one', () => {
  for (const how of [{}, { guard: true }, { apart: 500 }]) assert.deepEqual(blows(['babbo', 'gesu'], 4, how).map(cells), [[0], [1], [2], [0]], JSON.stringify(how));
  const [ticks] = blows(['babbo', 'gesu'], 1), ys = ticks.flat().map((x) => x.at[1]); assert.equal(count(ticks, 'thing'), 1); assert.equal(ys.at(-1), Math.max(...ys), 'it ends as low as it gets'); assert.ok(ys[0] < ys.at(-1) - 60);
  assert.deepEqual(blows(['bue', 'gesu'], 1).flat(2), [], 'nobody else has one');
});
test('the presents begin again with a match', () => {
  const wares = createWares(); assert.deepEqual(blows(['babbo', 'gesu'], 2, { wares }).map(cells), [[0], [1]]); assert.deepEqual(blows(['babbo', 'gesu'], 1, { wares }).map(cells), [[0]]);
});
test('the plank breaks on who is hit: its half goes, with splinters, and then he blows; on a guard and in the air it holds', () => {
  const [ticks] = blows(['giuseppe', 'gesu'], 1), first = (kind) => ticks.findIndex((said) => said.some((x) => x.kind === kind));
  assert.deepEqual(cells(ticks), [3]); assert.ok(count(ticks, 'chip') > 4 && count(ticks, 'puff') > 2); assert.equal(first('chip'), first('thing')); assert.ok(first('puff') > first('thing') + 5, `${first('puff')} after ${first('thing')}`);
  for (const how of [{ guard: true }, { apart: 500 }]) assert.deepEqual(blows(['giuseppe', 'gesu'], 1, how).flat(2), [], JSON.stringify(how));
  const [calm] = blows(['giuseppe', 'gesu'], 1, { calm: true }); assert.equal(count(calm, 'chip'), 0, 'no splinters for who asked for less motion'); assert.deepEqual(cells(calm), [3]);
});
