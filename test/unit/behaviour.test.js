import test from 'node:test';
import assert from 'node:assert/strict';
import { runReplay } from '../../src/sim/replay.js';
import { hashState } from '../../src/sim/hash.js';
import { CONFIG, script } from '../helpers/script.js';
import { behaviourOf, simulateMatch } from '../helpers/sim.js';

// The second anchor, next to the golden replay: what a player could see of Babbo Natale and Gesù. A new field of
// the state moves the golden replay and not this. If this moves, the two play differently: that must be
// wanted, and said in the commit.
test('the script', () => {
  assert.equal(hashState(behaviourOf(runReplay({ config: CONFIG, frames: script() }))), '0d7e6141');
});

for (const [chars, seed, ticks, winner, hash] of [
  [['babbo', 'gesu'], 5, 6969, 1, 'd10509a5'],
  [['gesu', 'babbo'], 6, 4865, 0, '6131aa9a'],
  [['babbo', 'babbo'], 7, 4884, 0, '30ecaac7'],
  [['gesu', 'gesu'], 8, 4459, 0, 'a0b48d8d'],
]) {
  test(`a whole match: ${chars.join(' against ')}, seed ${seed}`, () => {
    const r = simulateMatch({ chars, seed });
    assert.deepEqual([r.ticks, r.winner, hashState(behaviourOf(r.state))], [ticks, winner, hash]);
  });
}
