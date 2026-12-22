import test from 'node:test';
import assert from 'node:assert/strict';
import { createAccumulator } from '../../src/app/loop.js';
import { castOf } from '../../src/render/figures/cast.js';
import { createMotion } from '../../src/render/motion.js';
import { paceOf } from '../../src/render/pace.js';
import { getChar, ROSTER_ORDER } from '../../src/data/roster.js';
import { newFight, place } from '../helpers/sim.js';

// Where the look of a blow comes into what is not its own: the speed of the loop, the flash of a body, what a body is made of.
test('at half the rate the same ticks come half as often', () => {
  let rate = 1, n = 0; const a = createAccumulator({ rate: () => rate }), second = () => { for (let i = 0; i < 60; i++) n += a.advance(1000 / 60); };
  second(); assert.ok(n === 59 || n === 60, `${n}`);
  rate = 0.5; n = 0; second(); second(); assert.ok(n === 59 || n === 60, `${n}`);
  rate = 0; n = 0; second(); assert.equal(n, 0);
});
test('a fight goes at the speed of the screen', () => { assert.equal(paceOf(newFight({ chars: ['babbo', 'gesu'] })), 1); });

test('the flash of a body is asked, if there is someone to ask; else it is that of a fresh hit', () => {
  const s = place(newFight({ chars: ['babbo', 'gesu'] }), 300, 420), motion = createMotion(), poses = s.fighters.map((f) => motion.pose(s, f, getChar(f.charId)));
  Object.assign(s.fighters[1], { action: 'hitstun', actionTick: 0 });
  assert.deepEqual(castOf(s, s.fighters, poses).map((one) => one.flash), [null, getChar('babbo').skin.fx]);
  const asked = [], says = castOf(s, s.fighters, poses, { armored: () => true, flash: (f, i) => { asked.push([f, i]); return i ? null : '#ffffff'; } });
  assert.deepEqual(says.map((one) => one.flash), ['#ffffff', null], 'and no other rule beside it');
  assert.deepEqual(asked, [[s.fighters[0], 0], [s.fighters[1], 1]]);
});

test('each body says what it is made of', () => {
  for (const id of ROSTER_ORDER) assert.ok(['belly', 'cloth', 'wood', 'fur', 'scales'].includes(getChar(id).skin.body), id);
});
