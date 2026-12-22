import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, STAGE } from '../../src/sim/constants.js';
import { newFight, run, tap, place } from '../helpers/sim.js';

const gesuLeft = () => newFight({ chars: ['gesu', 'babbo'] });

test('jump arc', () => {
  const s = gesuLeft(); const [f0] = s.fighters;
  tap(s, IN.UP); run(s, 3);
  assert.equal(f0.y, 18); assert.equal(f0.action, 'jump');
  run(s, 17); assert.equal(f0.y, 171);
  run(s, 19); assert.equal(f0.y, 0); assert.equal(f0.action, 'idle');
});
test('forward jump', () => {
  const s = place(gesuLeft(), 330, 900);
  tap(s, IN.UP | IN.RIGHT); run(s, 39);
  assert.equal(s.fighters[0].x, 626); assert.equal(s.fighters[0].y, 0);
});
test('direction is fixed at the press', () => {
  const s = place(gesuLeft(), 330, 900);
  tap(s, IN.UP | IN.RIGHT); run(s, 39, IN.LEFT);
  assert.equal(s.fighters[0].x, 626);
});
test("Babbo's apex", () => {
  const s = newFight();
  tap(s, IN.UP); run(s, 20);
  assert.equal(s.fighters[0].y, 153);
});
test('crouch', () => {
  const s = newFight(); const [f0] = s.fighters;
  run(s, 5, IN.DOWN | IN.RIGHT);
  assert.ok(f0.crouching); assert.equal(f0.x, STAGE.START_X[0]);
});
test('holding UP jumps again and again', () => {
  const s = place(gesuLeft(), 330, 900); const [f0] = s.fighters;
  let takeoffs = 0, was = false;
  for (let i = 0; i < 240; i++) {
    run(s, 1, IN.UP);
    const j = f0.action === 'jumpsquat';
    if (j && !was) takeoffs += 1;
    was = j;
  }
  assert.ok(takeoffs >= 5, `takeoffs ${takeoffs}`);
});
