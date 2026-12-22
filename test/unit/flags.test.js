import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFlags } from '../../src/app/flags.js';

test('parseFlags', () => {
  assert.deepEqual(parseFlags('#autostart,cpu=off,seed=7'), { autostart: true, cpu: 'off', seed: '7' });
  assert.deepEqual(parseFlags(''), {});
  assert.deepEqual(parseFlags('#'), {});
});
