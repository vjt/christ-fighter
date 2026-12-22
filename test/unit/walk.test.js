import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, STAGE } from '../../src/sim/constants.js';
import { newFight, run, tap, place } from '../helpers/sim.js';

test('forward walk', () => {
  const s = newFight(); const [f0] = s.fighters;
  run(s, 10, IN.RIGHT);
  assert.equal(f0.x, STAGE.START_X[0] + 80); assert.equal(f0.action, 'walkF');
});
test('back walk', () => {
  const s = newFight(); const [f0] = s.fighters;
  run(s, 10, IN.LEFT);
  assert.equal(f0.x, STAGE.START_X[0] - 50); assert.equal(f0.action, 'walkB');
});
test('right-hand fighter walks forward', () => {
  const s = newFight();
  run(s, 10, 0, IN.LEFT);
  assert.equal(s.fighters[1].x, STAGE.START_X[1] - 110);
});
test('opposite directions cancel', () => {
  const s = newFight(); const [f0] = s.fighters;
  run(s, 10, IN.LEFT | IN.RIGHT);
  assert.equal(f0.x, STAGE.START_X[0]); assert.equal(f0.action, 'idle');
});
test('wall', () => {
  const s = newFight();
  run(s, 200, IN.LEFT);
  assert.equal(s.fighters[0].x, STAGE.WALL_L);
});
test('facing', () => {
  const s = newFight(); const [f0, f1] = s.fighters;
  assert.equal(f0.facing, 1); assert.equal(f1.facing, -1);
  place(s, 700, 300); tap(s);
  assert.equal(f0.facing, -1); assert.equal(f1.facing, 1);
});
test('tick grows by one per step', () => {
  const s = newFight(); const t = s.tick;
  tap(s); assert.equal(s.tick, t + 1);
  run(s, 9); assert.equal(s.tick, t + 10);
});
