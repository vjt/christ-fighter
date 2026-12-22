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
  [['babbo', 'gesu'], 5, 5829, 1, '84f492bb'],
  [['gesu', 'babbo'], 6, 7151, 1, '518a31f5'],
  [['babbo', 'babbo'], 7, 6198, 0, '01ee54da'],
  [['gesu', 'gesu'], 8, 6242, 0, 'd22c99f2'],
]) {
  test(`a whole match: ${chars.join(' against ')}, seed ${seed}`, () => {
    const r = simulateMatch({ chars, seed });
    assert.deepEqual([r.ticks, r.winner, hashState(behaviourOf(r.state))], [ticks, winner, hash]);
  });
}
