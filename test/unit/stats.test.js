import test from 'node:test';
import assert from 'node:assert/strict';
import { createStats } from '../../src/app/stats.js';

test('p95 of 1..100 is 95', () => {
  const s = createStats();
  for (let i = 1; i <= 100; i++) s.addStep(i);
  assert.equal(s.summary().stepMs.p95, 95);
});
test('median of 1..5 is 3', () => {
  const s = createStats();
  for (let i = 1; i <= 5; i++) s.addInput(i);
  const m = s.summary().inputMs;
  assert.equal(m.median, 3); assert.equal(m.count, 5); assert.equal(m.max, 5);
});
