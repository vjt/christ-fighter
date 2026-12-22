import test from 'node:test';
import assert from 'node:assert/strict';
import { nextRandom, chance } from '../../src/sim/rng.js';

const ten = (seed) => { const s = { rng: seed }; return Array.from({ length: 10 }, () => nextRandom(s)); };

test('same seed, same ten values', () => assert.deepEqual(ten(5), ten(5)));
test('state.rng changes at each call', () => {
  const s = { rng: 1 }; const seen = new Set();
  for (let i = 0; i < 10; i++) { nextRandom(s); seen.add(s.rng); }
  assert.equal(seen.size, 10);
});
test('values are integers in [0, 2^32)', () => {
  for (const v of ten(9)) assert.ok(Number.isInteger(v) && v >= 0 && v < 2 ** 32);
});
test('chance 0 and 100', () => {
  const s = { rng: 3 };
  for (let i = 0; i < 100; i++) { assert.equal(chance(s, 0), false); assert.equal(chance(s, 100), true); }
});
test('chance 50 is about half', () => {
  const s = { rng: 7 }; let n = 0;
  for (let i = 0; i < 10000; i++) if (chance(s, 50)) n++;
  assert.ok(n > 4700 && n < 5300, `${n}`);
});
