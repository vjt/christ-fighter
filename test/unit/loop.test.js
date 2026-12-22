import test from 'node:test';
import assert from 'node:assert/strict';
import { createAccumulator } from '../../src/app/loop.js';

test('basic steps', () => {
  assert.equal(createAccumulator().advance(17), 1);
  assert.equal(createAccumulator().advance(34), 2);
  const a = createAccumulator();
  assert.equal(a.advance(8), 0); assert.equal(a.advance(9), 1);
});
test('60 Hz frames give 60 steps per second', () => {
  const a = createAccumulator(); let n = 0;
  for (let i = 0; i < 600; i++) n += a.advance(1000 / 60);
  assert.ok(n === 599 || n === 600, `${n}`);
});
test('a 120 Hz screen does not run the game twice as fast', () => {
  const a = createAccumulator(); let n = 0;
  for (let i = 0; i < 1000; i++) n += a.advance(1000 / 120);
  assert.ok(n === 499 || n === 500, `${n}`);
});
test('P7 a 30 second gap is clamped', () => {
  const a = createAccumulator();
  assert.ok(a.advance(30000) <= 15);
  assert.equal(a.clamped, 1);
});
test('reset drops the remainder', () => {
  const a = createAccumulator();
  a.advance(10); a.reset();
  assert.equal(a.advance(10), 0);
});
