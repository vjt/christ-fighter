import test from 'node:test';
import assert from 'node:assert/strict';
import { runReplay } from '../../src/sim/replay.js';
import { hashState } from '../../src/sim/hash.js';
import { CONFIG, script } from '../helpers/script.js';

// If this hash changes, the simulation changed: it must be intended and explained in the commit
// that updates it.
const GOLDEN = '128ad981';

test('the golden replay', () => {
  const a = hashState(runReplay({ config: CONFIG, frames: script() }));
  const b = hashState(runReplay({ config: CONFIG, frames: script() }));
  assert.equal(a, b, 'a replay must be deterministic');
  assert.equal(a, GOLDEN, `the replay hash is now ${a}`);
});
