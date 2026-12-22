import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { damageOf } from '../../src/sim/combat.js';
import { newFight, run, tap, place, HP, runCollect } from '../helpers/sim.js';

const near = () => place(newFight(), 400, 500);

test('the more hits a combo has, the less the next one takes off', () => {
  const [f] = newFight().fighters, got = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => damageOf(f, { damage: 100 }, n));
  assert.deepEqual(got, [100, 100, 80, 70, 60, 50, 40, 40, 40]);
});

test('COLPO COLPO chains', () => {
  const s = near(); const [, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 5); tap(s, IN.LIGHT); run(s, 12);
  assert.equal(f1.hp, HP(s, 1) - 60);
  assert.equal(f1.comboHits, 2);
});

test('mashing COLPO gives the three-hit string and stops', () => {
  const s = near(); const [f0, f1] = s.fighters;
  const ev = [];
  for (let i = 0; i < 48; i++) { tap(s, i % 8 === 0 ? IN.LIGHT : 0); ev.push(...s.events); }
  ev.push(...runCollect(s, 10));
  assert.equal(f1.hp, HP(s, 1) - 100);
  assert.ok(f1.action === 'knockdown' || f1.action === 'down', f1.action);
  assert.ok(ev.some((e) => e.type === 'hit' && e.combo === 3));
  run(s, 40);
  assert.equal(f0.action, 'idle');
  assert.equal(f0.moveId, null);
});

test('COLPO BOTTA', () => {
  const s = near();
  tap(s, IN.LIGHT); run(s, 5); tap(s, IN.HEAVY); run(s, 14);
  assert.equal(s.fighters[1].hp, HP(s, 1) - 120);
});

test('repeat rule: the same move id twice knocks down', () => {
  const s = near(); const [, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 19); tap(s, IN.LIGHT); run(s, 4);
  assert.equal(f1.hp, HP(s, 1) - 60);
  assert.equal(f1.action, 'knockdown');
});

test('the count resets when the defender can act again', () => {
  const s = near(); const [, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 4);
  run(s, 40);
  assert.equal(f1.comboHits, 0);
  place(s, 400, 500);
  const hp = f1.hp;
  tap(s, IN.LIGHT); run(s, 4);
  assert.equal(f1.comboHits, 1);
  assert.equal(f1.hp, hp - 30);
});

test('a blocked L1 still chains', () => {
  const s = near(); const [f0] = s.fighters;
  tap(s, IN.LIGHT, IN.RIGHT); run(s, 4, 0, IN.RIGHT);
  assert.equal(s.fighters[1].action, 'blockstun');
  run(s, 1, 0, IN.RIGHT);
  tap(s, IN.LIGHT, IN.RIGHT);
  run(s, 6, 0, IN.RIGHT);
  assert.equal(f0.moveId, 'L2');
});

test('a whiffed L1 does not chain', () => {
  const s = place(newFight(), 300, 700); const [f0] = s.fighters;
  tap(s, IN.LIGHT); run(s, 5); tap(s, IN.LIGHT); run(s, 3);
  assert.equal(f0.moveId, 'L1');
});

test('a chained blow keeps the stance of the one before, whatever the stick does', () => {
  const s = near(), [a] = s.fighters;
  tap(s, IN.LIGHT);
  while (a.moveConnect === null) run(s, 1);
  while (s.hitstop) run(s, 1);
  tap(s, IN.LIGHT | IN.DOWN); run(s, 1, IN.DOWN);
  assert.deepEqual([a.moveId, a.crouching], ['L2', false]);
});
