import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, RULES, STAGE } from '../../src/sim/constants.js';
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
// The other one has got behind him while he could not turn.
test('whatever he begins he begins turned to the other one, also on the first tick on which he is free, and when it cuts a blow short', () => {
  const free = { up: { action: 'getup', actionTick: RULES.GETUP_TICKS - 1 }, reeled: { action: 'hitstun' }, struck: { action: 'attack', moveId: 'H', actionTick: 30 }, still: { action: 'attack', moveId: 'glory', actionTick: 9 } };
  const cut = { landed: { action: 'attack', moveId: 'L1', actionTick: 5, moveConnect: 'hit' }, squat: { action: 'jumpsquat', actionTick: 1 } }, presses = { special: [IN.SPECIAL | IN.LEFT, 'slitta'], super: [IN.SUPER, 'tormenta'] };
  for (const [set, list] of [[free, { ...presses, blow: [IN.LIGHT, 'L1'] }], [cut, presses]]) for (const [how, is] of Object.entries(set)) for (const [what, [bits, move]] of Object.entries(list)) {
    const s = place(newFight(), 700, 600), [f] = s.fighters; Object.assign(f, { meter: RULES.METER_MAX, facing: 1 }, is); tap(s, bits); assert.deepEqual([f.moveId, f.facing], [move, -1], `${how}, ${what}`);
  }
  const s = place(newFight(), 700, 600), [f] = s.fighters; Object.assign(f, { facing: 1 }, cut.landed); run(s, 3); assert.deepEqual([f.moveId, f.facing], ['L1', 1], 'a blow that nothing cuts short goes on as it began');
});
test('tick grows by one per step', () => {
  const s = newFight(); const t = s.tick;
  tap(s); assert.equal(s.tick, t + 1);
  run(s, 9); assert.equal(s.tick, t + 10);
});
