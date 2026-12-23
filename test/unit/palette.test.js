import test from 'node:test';
import assert from 'node:assert/strict';
import { CLOTHES } from '../../src/data/clothes.js';
import { ROSTER } from '../../src/data/roster.js';
import { castDoubles, castOf } from '../../src/render/figures/cast.js';
import { createMotion } from '../../src/render/motion.js';
import { colorOf, isDouble, pickedOf, setOf, setsOf, settle, wear } from '../../src/render/palette.js';
import { newFight, run } from '../helpers/sim.js';

test('against his double the second fighter wears the next clothes; two different saints come as they are', () => {
  for (const id of Object.keys(ROSTER)) {
    const s = newFight({ chars: [id, id] });
    assert.deepEqual(setsOf(s), [0, 1]); assert.deepEqual([colorOf(s, 0), colorOf(s, 1)], [ROSTER[id].skin.color, CLOTHES[id][1]]); assert.deepEqual([isDouble(s, 0), isDouble(s, 1)], [false, true]);
  }
  const s = newFight({ chars: ['babbo', 'gesu'] });
  assert.deepEqual(setsOf(s), [0, 0]); assert.deepEqual([isDouble(s, 0), isDouble(s, 1)], [false, false]);
  assert.deepEqual([colorOf(s, 0), colorOf(s, 1)], [ROSTER.babbo.skin.color, ROSTER.gesu.skin.color]);
});
test('what they wear is known to who draws a match and to nobody else: the state of the match and all that comes of it are the same', () => {
  const plain = newFight({ chars: ['bue', 'bue'] }), dressed = newFight({ chars: ['bue', 'bue'] }); wear(dressed, [3, 3]);
  assert.deepEqual([setOf(dressed, 0), setOf(dressed, 1)], [3, 1]); assert.equal(colorOf(dressed, 0), CLOTHES.bue[3]);
  run(plain, 300); run(dressed, 300); assert.equal(JSON.stringify(dressed), JSON.stringify(plain));
});
test('who goes without his clothes has on the first ones, for his plate and for all that is of his colour; what was chosen is kept, and he has it on when it is here', () => {
  const s = newFight({ chars: ['babbo', 'babbo'] }); wear(s, [2, 3]); assert.deepEqual(setsOf(s), [2, 3]); settle(s, (id, set) => set !== 3);
  assert.deepEqual(setsOf(s), [2, 0]); assert.deepEqual([colorOf(s, 0), colorOf(s, 1)], [CLOTHES.babbo[2], ROSTER.babbo.skin.color]); assert.deepEqual(pickedOf(s), [2, 3]); settle(s, () => true); assert.deepEqual(setsOf(s), [2, 3]);
});
test('the cast says what each wears, and a double what its owner does', () => {
  const s = newFight({ chars: ['gesu', 'babbo'] }); wear(s, [2, 3]); const motion = createMotion(), cast = castOf(s, s.fighters, s.fighters.map((f) => motion.pose(s, f, ROSTER[f.charId])));
  assert.deepEqual(cast.map((one) => one.set), [2, 3]); s.doubles = [{ owner: 0, dx: 60, life: 100 }]; assert.deepEqual(castDoubles(s, cast).map((one) => one.set), [2]);
});
