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
  assert.equal(hashState(behaviourOf(runReplay({ config: CONFIG, frames: script() }))), '80582b95');
});

for (const [chars, seed, ticks, winner, hash] of [
  [['babbo', 'gesu'], 5, 3775, 0, '7e926310'],
  [['gesu', 'babbo'], 6, 8118, 1, '26153f38'],
  [['babbo', 'babbo'], 7, 4849, 0, 'fb23b9b1'],
  [['gesu', 'gesu'], 8, 6038, 1, '958ae752'],
]) {
  test(`a whole match: ${chars.join(' against ')}, seed ${seed}`, () => {
    const r = simulateMatch({ chars, seed });
    assert.deepEqual([r.ticks, r.winner, hashState(behaviourOf(r.state))], [ticks, winner, hash]);
  });
}
