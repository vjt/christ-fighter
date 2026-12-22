import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { newFight, run, tap, place, HP } from '../helpers/sim.js';

test('crouching COLPO is cL and hits for 25', () => {
  const s = place(newFight(), 400, 480); const [f0, f1] = s.fighters;
  run(s, 2, IN.DOWN);
  tap(s, IN.DOWN | IN.LIGHT);
  assert.equal(f0.moveId, 'cL');
  run(s, 4);
  assert.equal(f1.hp, HP(s, 1) - 25);
});

test('cH is low: it hits a standing guard and is blocked by a crouching one', () => {
  let s = place(newFight(), 400, 480);
  run(s, 2, IN.DOWN, IN.RIGHT);
  tap(s, IN.DOWN | IN.LOW_HEAVY, IN.RIGHT);
  run(s, 8, IN.DOWN, IN.RIGHT);
  assert.equal(s.fighters[1].hp, HP(s, 1) - 80);
  assert.equal(s.fighters[1].action, 'knockdown');

  s = place(newFight(), 400, 480);
  run(s, 2, IN.DOWN, IN.DOWN | IN.RIGHT);
  tap(s, IN.DOWN | IN.LOW_HEAVY, IN.DOWN | IN.RIGHT);
  run(s, 8, IN.DOWN, IN.DOWN | IN.RIGHT);
  assert.equal(s.fighters[1].hp, HP(s, 1));
  assert.equal(s.fighters[1].action, 'blockstun');
});

function airHeavy() {
  const s = place(newFight(), 400, 470);
  tap(s, IN.UP); run(s, 20);
  tap(s, IN.HEAVY);
  assert.equal(s.fighters[0].moveId, 'jH');
  run(s, 6);
  return s;
}

test('jH is high: a standing guard blocks it', () => {
  const s = airHeavy();
  tap(s, 0, IN.RIGHT);
  assert.equal(s.fighters[1].action, 'blockstun');
  assert.equal(s.fighters[1].hp, HP(s, 1));
});

test('jH is high: a crouching guard does not', () => {
  const s = place(newFight(), 400, 470);
  tap(s, IN.UP, IN.DOWN | IN.RIGHT); run(s, 20, 0, IN.DOWN | IN.RIGHT);
  tap(s, IN.HEAVY, IN.DOWN | IN.RIGHT);
  assert.equal(s.fighters[0].moveId, 'jH');
  run(s, 6, 0, IN.DOWN | IN.RIGHT);
  run(s, 2, 0, IN.DOWN | IN.RIGHT);
  assert.equal(s.fighters[1].hp, HP(s, 1) - 70);
});

test('one air attack per jump', () => {
  const s = newFight(); const [f0] = s.fighters;
  tap(s, IN.UP); run(s, 20);
  tap(s, IN.LIGHT);
  assert.equal(f0.moveId, 'jL');
  run(s, 13); // the active ticks are over: back to falling
  assert.equal(f0.action, 'jump');
  tap(s, IN.HEAVY);
  assert.equal(f0.moveId, null);
  assert.equal(f0.action, 'jump');
});

test('landing ends the air move', () => {
  const s = newFight(); const [f0] = s.fighters;
  tap(s, IN.UP); run(s, 31);
  tap(s, IN.LIGHT);
  assert.equal(f0.moveId, 'jL');
  for (let i = 0; i < 40 && f0.y > 0; i++) tap(s);
  assert.equal(f0.y, 0);
  assert.equal(f0.action, 'idle');
  assert.equal(f0.moveId, null);
});
