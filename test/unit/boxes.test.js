import test from 'node:test';
import assert from 'node:assert/strict';
import { worldBox, hurtbox, overlap } from '../../src/sim/boxes.js';
import { getChar } from '../../src/data/roster.js';

test('worldBox mirrors with facing', () => {
  const f = { x: 500, y: 0, facing: -1 };
  assert.deepEqual(worldBox(f, { x: 75, y: 130, w: 70, h: 30 }), { l: 390, r: 460, b: 130, t: 160 });
});
test('touching boxes do not overlap, sharing area does', () => {
  const a = { l: 0, r: 10, b: 0, t: 10 };
  assert.equal(overlap(a, { l: 10, r: 20, b: 0, t: 10 }), false);
  assert.equal(overlap(a, { l: 0, r: 10, b: 10, t: 20 }), false);
  assert.equal(overlap(a, { l: 9, r: 20, b: 9, t: 20 }), true);
});
test('hurtbox is crouchH tall when crouching', () => {
  const c = getChar('babbo');
  const f = { x: 500, y: 0, facing: 1, action: 'crouch', crouching: true };
  assert.equal(hurtbox(f, c).t, 140);
  f.crouching = false; f.action = 'idle';
  assert.equal(hurtbox(f, c).t, 210);
  f.action = 'down';
  assert.equal(hurtbox(f, c), null);
});
test('a hurtbox of its own may begin later: he leans out of his place with the blow', () => {
  const c = getChar('madonna'), { startup, active, hurtbox: { x, w, h, from } } = c.moves.coda, whole = { l: 500 - c.stats.w / 2, r: 500 + c.stats.w / 2, b: 0, t: c.stats.h };
  const f = { charId: 'madonna', x: 500, y: 0, facing: 1, action: 'attack', moveId: 'coda', crouching: false }, at = (actionTick) => hurtbox({ ...f, actionTick }, c);
  assert.equal(from, startup);
  assert.deepEqual(at(from - 1), whole); assert.deepEqual(at(startup + active), whole);
  for (const tick of [from, startup + active - 1]) assert.deepEqual(at(tick), { l: 500 + x - w / 2, r: 500 + x + w / 2, b: 0, t: h }, `${tick}`);
});
test('a move with a hurtbox of its own changes what can be hit, up to its recovery', () => {
  const c = getChar('madonna'), { startup, active, hurtbox: low } = c.moves.strisciata;
  const f = { charId: 'madonna', x: 500, y: 0, facing: -1, action: 'attack', moveId: 'strisciata', actionTick: 0, crouching: false };
  for (const [tick, w, h] of [[0, low.w, low.h], [startup + active - 1, low.w, low.h], [startup + active, c.stats.w, c.stats.h]]) {
    f.actionTick = tick;
    assert.deepEqual(hurtbox(f, c), { l: 500 - w / 2, r: 500 + w / 2, b: 0, t: h }, `${tick}`);
  }
  Object.assign(f, { action: 'knockdown', actionTick: 0 }); assert.equal(hurtbox(f, c), null);
});
