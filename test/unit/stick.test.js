import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { stickBits } from '../../src/input/stick.js';

test('stickBits, R = 66', () => {
  const c = (dx, dy, want) => assert.equal(stickBits(dx, dy, 66), want, `${dx},${dy}`);
  c(0, 0, 0); c(20, 0, IN.RIGHT); c(10, 0, 0); c(-20, 0, IN.LEFT);
  c(0, -30, 0); c(0, -40, IN.UP); c(0, 35, IN.DOWN);
  c(30, -40, IN.RIGHT | IN.UP); c(30, 35, IN.RIGHT | IN.DOWN);
});
