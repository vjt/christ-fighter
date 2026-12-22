import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { createEffects } from '../../src/render/effects.js';
import { getChar } from '../../src/data/roster.js';
import { newFight, place } from '../helpers/sim.js';

// plays `inputs` for fighter 0 and gives the largest shake seen
function play(fx, s, inputs, other = 0) {
  let top = 0;
  fx.watch(s);
  for (const bits of inputs) {
    step(s, [bits, other]);
    fx.watch(s);
    for (const e of s.events) fx.add(e, s);
    const { dx, dy } = fx.shake(s.tick);
    top = Math.max(top, Math.hypot(dx, dy));
  }
  return top;
}
const press = (bit, n = 40) => [bit, ...Array(n).fill(0)];
const near = (opts) => place(newFight(opts), 400, 480);

test('the shake grows with the hit: a jab is under a unit, a super is the strongest', () => {
  const jab = play(createEffects(), near(), press(IN.LIGHT));
  const heavy = play(createEffects(), near(), press(IN.HEAVY));
  const s = near(); s.fighters[0].meter = 1000;
  const sup = play(createEffects(), s, press(IN.SUPER, 80));
  assert.ok(jab > 0 && jab < 1, `jab ${jab}`);
  assert.ok(heavy > 2 * jab, `heavy ${heavy}`);
  assert.ok(sup > 2 * heavy && sup <= 8, `super ${sup}`);
});
test('whoever steps on the nail shakes the screen too', () => {
  const fx = createEffects(), s = place(newFight({ chars: ['giuseppe', 'babbo'] }), 400, 600);
  assert.equal(play(fx, s, press(IN.SPECIAL | IN.LEFT, 40)), 0); // it is on the floor
  assert.equal(s.hazards.length, 1);
  s.fighters[1].x = s.hazards[0].x + 20;
  const top = play(fx, s, [0, 0, 0, 0]);
  assert.equal(s.hazards.length, 0); assert.ok(top > 0 && top < 8, `${top}`); assert.equal(fx.count('spark'), 1);
});
test('no shake on a block, nor for who asked for less motion', () => {
  assert.equal(play(createEffects(), near(), press(IN.HEAVY), IN.RIGHT), 0);
  const fx = createEffects({ calm: () => true });
  assert.equal(play(fx, near(), press(IN.HEAVY, 10)), 0);
  assert.equal(fx.count('spark'), 1); // the spark stays
});
test('a hit leaves nothing behind', () => {
  const fx = createEffects(), s = near();
  play(fx, s, press(IN.HEAVY, 100));
  for (const kind of ['spark', 'text', 'dust']) assert.equal(fx.count(kind), 0, kind);
  assert.deepEqual(fx.shake(s.tick), { dx: 0, dy: 0 });
});
test('dust: a landing, a dash, not a walk', () => {
  let fx = createEffects();
  play(fx, place(newFight(), 300, 800), Array(20).fill(IN.RIGHT));
  assert.equal(fx.count('dust'), 0);
  let s = place(newFight(), 300, 800);
  play(fx, s, [IN.UP]); while (s.fighters[0].y === 0) play(fx, s, [0]);
  assert.equal(fx.count('dust'), 0);
  while (s.fighters[0].y > 0) play(fx, s, [0]);
  assert.equal(fx.count('dust'), 2);
  fx = createEffects();
  play(fx, place(newFight(), 300, 800), press(IN.SPECIAL | IN.RIGHT, 20));
  assert.ok(fx.count('dust') >= 2, `${fx.count('dust')} puffs`);
});
test('a new match starts clean', () => {
  const fx = createEffects(), s = near();
  play(fx, s, press(IN.HEAVY, 10));
  assert.equal(fx.count('spark'), 1);
  const n = near(); fx.watch(n);
  assert.equal(fx.count('spark'), 0); assert.deepEqual(fx.shake(n.tick), { dx: 0, dy: 0 });
});
test('who takes a hit without flinching glows as long as the game stands still for it', () => {
  const fx = createEffects(), s = place(newFight({ chars: ['giuseppe', 'babbo'] }), 400, 480), glow = [];
  fx.watch(s);
  for (const [a, b] of [[IN.HEAVY, 0], [0, 0], [0, IN.LIGHT], ...Array(30).fill([0, 0])]) {
    step(s, [a, b]); fx.watch(s);
    for (const e of s.events) { fx.add(e, s); if (e.type === 'hit' && e.armored) glow.push(e.defender); }
    if (glow.length) glow.push(fx.armored(0, s.tick));
    assert.equal(fx.armored(1, s.tick), false);
  }
  assert.equal(glow[0], 0, 'the armored hit'); assert.equal(glow[1], true);
  assert.equal(glow.filter((v) => v === true).length, getChar('babbo').moves.L1.hitstop);
});
