import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSTER } from '../../src/data/roster.js';
import { colorOf, inAlt } from '../../src/render/palette.js';
import { newFight } from '../helpers/sim.js';

test('against his double the second fighter wears the other colour', () => {
  for (const id of Object.keys(ROSTER)) {
    const s = newFight({ chars: [id, id] });
    assert.deepEqual([colorOf(s, 0), colorOf(s, 1)], [ROSTER[id].skin.color, ROSTER[id].skin.alt]);
    assert.deepEqual([inAlt(s, 0), inAlt(s, 1)], [false, true]);
  }
});
test('two different saints wear their own', () => {
  const s = newFight({ chars: ['babbo', 'gesu'] });
  assert.deepEqual([inAlt(s, 0), inAlt(s, 1)], [false, false]);
  assert.deepEqual([colorOf(s, 0), colorOf(s, 1)], [ROSTER.babbo.skin.color, ROSTER.gesu.skin.color]);
});
