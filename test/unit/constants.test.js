import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, IN_DIRS, IN_ACTIONS, IN_SWIPES, STAGE } from '../../src/sim/constants.js';

test('the fourteen IN values are distinct powers of two', () => {
  const v = Object.values(IN);
  assert.equal(v.length, 14);
  assert.equal(new Set(v).size, 14);
  for (const x of v) assert.ok(x > 0 && (x & (x - 1)) === 0, `${x} not a power of two`);
});

test('masks', () => {
  assert.equal(IN_DIRS, 15);
  assert.equal(IN_ACTIONS, 16368);
  assert.equal(IN_SWIPES, 3840);
});

test('walls are 860 apart', () => {
  assert.equal(STAGE.WALL_R - STAGE.WALL_L, 860);
});
