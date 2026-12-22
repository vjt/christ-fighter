import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { newFight, run, tap, place } from '../helpers/sim.js';

const move = (bits, b = 0) => { const s = place(newFight(), 300, 700); tap(s, bits, b); return s.fighters[0].moveId; };

test('each button starts the move it names, from standing', () => {
  assert.equal(move(IN.LIGHT), 'L1');
  assert.equal(move(IN.HEAVY), 'H');
  assert.equal(move(IN.LOW_LIGHT), 'K1');
  assert.equal(move(IN.LOW_HEAVY), 'K2');
});
test('the low buttons are kicks and do not crouch the fighter', () => {
  const s = place(newFight(), 300, 700); tap(s, IN.LOW_HEAVY);
  assert.equal(s.fighters[0].crouching, false);
});
test('DOWN picks the crouching version of each button', () => {
  for (const [bits, id] of [[IN.LIGHT, 'cL'], [IN.HEAVY, 'cU'], [IN.LOW_LIGHT, 'cK'], [IN.LOW_HEAVY, 'cH']]) {
    const s = place(newFight(), 300, 700);
    run(s, 2, IN.DOWN); tap(s, bits | IN.DOWN);
    assert.equal(s.fighters[0].moveId, id);
    assert.equal(s.fighters[0].crouching, true);
  }
});
test('either height gives the air move', () => {
  for (const [bits, id] of [[IN.LIGHT, 'jL'], [IN.LOW_LIGHT, 'jL'], [IN.HEAVY, 'jH'], [IN.LOW_HEAVY, 'jH']]) {
    const s = place(newFight(), 300, 700);
    run(s, 1, IN.UP); run(s, 8);
    assert.equal(s.fighters[0].action, 'jump');
    tap(s, bits); assert.equal(s.fighters[0].moveId, id);
  }
});
test('a crouching low kick cancels into the sweep', () => {
  const s = place(newFight(), 400, 480);
  run(s, 2, IN.DOWN);
  tap(s, IN.LOW_LIGHT | IN.DOWN, IN.DOWN); run(s, 5, IN.DOWN); tap(s, IN.LOW_HEAVY | IN.DOWN, IN.DOWN); run(s, 8, IN.DOWN);
  assert.equal(s.fighters[0].moveId, 'cH');
});
