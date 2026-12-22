import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { createInputManager } from '../../src/input/manager.js';

test('sources are merged and held() reports the last sample', () => {
  const a = { poll: () => ({ held: IN.RIGHT, pulses: 0 }) };
  const b = { poll: () => ({ held: IN.UP, pulses: IN.LIGHT }) };
  const m = createInputManager([a, b]);
  assert.equal(m.sample(), IN.RIGHT | IN.UP | IN.LIGHT);
  assert.equal(m.held(), IN.RIGHT | IN.UP);
});
