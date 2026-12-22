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

// What `inputs` of fighter 0 leave in blood: how many drops, the most there were at once.
function bleeds(chars, inputs, { other = 0, gap = 80, before = () => {} } = {}) {
  const fx = createEffects(), s = place(newFight({ chars }), 400, 400 + gap); before(s); step(s, [0, 0]); fx.watch(s);
  let most = 0;
  for (const bits of inputs) { step(s, [bits, other]); fx.watch(s); for (const e of s.events) fx.add(e, s); most = Math.max(most, fx.count('blood')); }
  return { most, fx, s };
}
test('blood: a strong blow and a special that land, 6 to 12 drops', () => {
  for (const [what, bit] of [['strong punch', IN.HEAVY], ['strong kick', IN.LOW_HEAVY], ['from below', IN.HEAVY | IN.DOWN], ['special', IN.SPECIAL | IN.RIGHT]]) for (const id of ['babbo', 'giuseppe', 'asinello', 'bue']) {
    const { most } = bleeds([id, 'babbo'], press(bit));
    assert.ok(most >= 6 && most <= 12, `${id}, ${what}: ${most}`);
  }
});
test('no blood: quick blows, the guard, armor, a grab, a cry, steam, spit', () => {
  const none = (what, ...a) => { const { most, s } = bleeds(...a); assert.equal(most, 0, what); return s; };
  for (const bit of [IN.LIGHT, IN.LOW_LIGHT, IN.LIGHT | IN.DOWN]) assert.ok(none('quick', ['babbo', 'gesu'], press(bit)).fighters[1].hp < getChar('gesu').stats.hp);
  none('guard', ['babbo', 'gesu'], press(IN.HEAVY), { other: IN.RIGHT });
  for (const [id, bit, gap] of [['bue', IN.SPECIAL | IN.SW_LEFT, 80], ['madonna', IN.SPECIAL | IN.SW_LEFT, 100], ['asinello', IN.SPECIAL, 100], ['bue', IN.SPECIAL, 110], ['madonna', IN.SPECIAL, 200]]) {
    const s = none(`${id} ${bit}`, [id, 'babbo'], press(bit, 90), { gap });
    assert.ok(s.fighters[1].hp < getChar('babbo').stats.hp, `${id} ${bit}: it has hit`);
  }
  const fx = createEffects(), s = place(newFight({ chars: ['giuseppe', 'babbo'] }), 400, 480); let armored = 0; // his strong blow against a strong one
  for (const [a, b] of [[IN.HEAVY, 0], [0, IN.HEAVY], ...Array(9).fill([0, 0])]) { step(s, [a, b]); fx.watch(s); for (const e of s.events) { fx.add(e, s); if (e.type === 'hit' && e.armored) { armored++; assert.equal(fx.count('blood'), 0, 'armor'); } } }
  assert.equal(armored, 1);
});
test('blood: more at the K.O., once, and all of it is gone some seconds later', () => {
  const { most, fx, s } = bleeds(['babbo', 'giuseppe'], press(IN.HEAVY), { before: (s) => { s.fighters[1].hp = 5; } });
  assert.equal(s.phase, 'ko'); assert.ok(most > 20 && most < 30, `${most}`);
  play(fx, s, Array(400).fill(0)); assert.equal(fx.count('blood'), 0);
  const quick = bleeds(['babbo', 'giuseppe'], press(IN.LIGHT), { before: (s) => { s.fighters[1].hp = 5; } });
  assert.ok(quick.most > 10 && quick.most < most, `the last one may be a quick blow: ${quick.most}`);
});
test('blood takes its dice from the drawing: the match does not know of it', () => {
  const run = (fx) => { const s = near(); for (const bits of press(IN.HEAVY, 60)) { step(s, [bits, 0]); if (fx) { fx.watch(s); for (const e of s.events) fx.add(e, s); } } return s; };
  const fx = createEffects(); assert.deepEqual(run(fx), run(null)); assert.ok(fx.count('blood') > 0);
});
