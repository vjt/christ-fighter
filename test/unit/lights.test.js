import test from 'node:test';
import assert from 'node:assert/strict';
import { gustOf, sinceOf, swingOf } from '../../src/render/lights.js';

// How a light of a place answers a blow (src/render/lights.js): the rule alone, with the numbers a place could have.
const SWAY = [0.2, 64, 150], GUTTER = [0.5, 40];
const blow = (more = {}) => ({ born: 100, much: 1, way: 1, at: 800, ...more });
const swings = (b, sway = SWAY) => Array.from({ length: sway[2] + 20 }, (_, t) => swingOf(t, b, sway));
const flames = (b, gutter = GUTTER) => Array.from({ length: gutter[1] + 20 }, (_, t) => gustOf(t, b, gutter));
// the farthest it goes on each side, in the order it gets there
const turns = (all) => all.filter((a, i) => i > 0 && i < all.length - 1 && Math.abs(a) > 1e-9 && (a - all[i - 1]) * (all[i + 1] - a) <= 0);

test('a light that hangs goes out the way the blow went and comes back, less each time, until it hangs still', () => {
  const all = swings(blow()), ends = turns(all);
  assert.equal(all[0], 0, 'it does not jump');
  const first = all.indexOf(ends[0]); assert.ok(first > SWAY[1] / 8 && first <= SWAY[1] / 4 && all.slice(1, first + 1).every((a, i) => a > all[i]), `to our right first, for nearly a quarter of a swing: ${first} ticks`);
  assert.ok(ends.length >= 4, `it turns ${ends.length} times`);
  ends.forEach((a, i) => { assert.equal(Math.sign(a), i % 2 ? -1 : 1, `turn ${i}`); assert.ok(!i || Math.abs(a) < Math.abs(ends[i - 1]), `turn ${i} is less`); });
  assert.ok(Math.abs(ends[0]) < SWAY[0] && Math.abs(ends[0]) > 0.7 * SWAY[0], `the hardest blow sends it nearly as far as the place says: ${ends[0]}`);
  assert.ok(all.slice(SWAY[2]).every((a) => a === 0) && Math.abs(all[SWAY[2] - 1]) < 1e-4, 'and it comes to rest without a step');
  swings(blow({ way: -1 })).forEach((a, t) => assert.equal(a + all[t], 0, `a blow to our left: the same, the other way: tick ${t}`));
});

test('a harder blow sends it farther, in the same time; one that did not shake the stage does nothing', () => {
  const hard = swings(blow()), soft = swings(blow({ much: 0.5 }));
  hard.forEach((a, t) => assert.ok(Math.abs(soft[t] - a / 2) < 1e-12, `tick ${t}`));
  assert.ok(swings(blow({ much: 0 })).every((a) => a === 0)); assert.ok(flames(blow({ much: 0 })).every((f) => f === 1));
  assert.equal(swingOf(-1, blow(), SWAY), 0); assert.equal(gustOf(-1, blow(), GUTTER), 1); assert.equal(swingOf(NaN, blow(), SWAY), 0); assert.equal(gustOf(NaN, blow(), GUTTER), 1);
});

test('a flame is low at once and comes back trembling, never to more than it was', () => {
  const all = flames(blow());
  assert.equal(all[0], 1 - GUTTER[0], 'the hardest blow takes what the place says, at once');
  assert.ok(all.every((f) => f > 0 && f <= 1)); assert.ok(all.slice(GUTTER[1]).every((f) => f === 1) && 1 - all[GUTTER[1] - 1] < 1e-3, 'and it burns as before, without a step');
  const ups = all.slice(0, GUTTER[1]).filter((f, i) => i && f < all[i - 1]).length; assert.ok(ups >= 3, `it trembles: ${ups} times it goes down again`);
  const half = flames(blow({ much: 0.5 })); all.forEach((f, t) => assert.ok(Math.abs(1 - half[t] - (1 - f) / 2) < 1e-12, `a blow half as hard takes half as much: tick ${t}`));
  assert.deepEqual(flames(blow({ way: -1 })), all, 'whichever way it went');
});

test('a light farther from the blow answers later, and one that it has not reached yet is still', () => {
  const b = blow();
  assert.equal(sinceOf(100, b, 800), 0); assert.equal(sinceOf(130, b, 800), 30);
  assert.equal(sinceOf(130, b, 400), 20); assert.equal(sinceOf(130, b, 1200), 20, 'as far on the other side: as late');
  assert.ok(sinceOf(105, b, 1200) < 0); assert.equal(swingOf(sinceOf(105, b, 1200), b, SWAY), 0); assert.equal(gustOf(sinceOf(105, b, 1200), b, GUTTER), 1);
  assert.ok(sinceOf(99, b, 800) < 0, 'before the blow');
  assert.ok(sinceOf(100, blow({ born: -1e9 }), 800) > 1e8 && swingOf(sinceOf(100, blow({ born: -1e9 }), 800), b, SWAY) === 0, 'no blow yet');
});
