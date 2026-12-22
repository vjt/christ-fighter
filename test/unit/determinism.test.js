import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { hashState } from '../../src/sim/hash.js';
import { newFight } from '../helpers/sim.js';

function script(i) {
  const a = [IN.RIGHT, IN.RIGHT, 0, IN.LEFT, IN.LEFT | IN.UP][(i >> 3) % 5];
  const b = [IN.LEFT, 0, IN.RIGHT, IN.LEFT, IN.DOWN][(i >> 4) % 5];
  return [a, b];
}
function play(s, from, to) { for (let i = from; i < to; i++) step(s, script(i)); return s; }

test('same script twice gives the same hash', () => {
  assert.equal(hashState(play(newFight(), 0, 200)), hashState(play(newFight(), 0, 200)));
});
test('JSON round trip behaves like the original', () => {
  const s = play(newFight(), 0, 50);
  const c = JSON.parse(JSON.stringify(s));
  play(s, 50, 100); play(c, 50, 100);
  assert.equal(hashState(s), hashState(c));
});
test('hashState format', () => {
  assert.match(hashState(newFight()), /^[0-9a-f]{8}$/);
});
