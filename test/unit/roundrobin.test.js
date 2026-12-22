import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { mirrors, roundRobin } from '../helpers/sim.js';

// The computer against itself, every pair: it catches broken numbers, it does not
// prove that the game is fair. Each seed is played from both sides, so a pair is 200 matches: the score of an even
// pair then moves by 7 points either way (95 %). With the 40 of before it was 15, and Babbo Natale against Gesù
// came out at 65 % when 1000 matches say 52.
const SEEDS = 100;
const PAIR = [20, 80]; // % of the matches won by either side
const PACE = [600, 3000]; // ticks, the median fight phase
const SHARE = [42, 58]; // % of all his matches won by a fighter: 1000 matches, ±3 points
const MIRROR = [30, 70]; // % of the matches against himself won by the one on the left
const inside = (x, [from, to]) => x >= from && x <= to;

test('no pair is hopeless, no fight drags, nobody is above or below the others', (t) => {
  const t0 = performance.now(), { pairs, share } = roundRobin({ ids: ROSTER_ORDER, seeds: SEEDS }), ms = performance.now() - t0;
  const n = 2 * SEEDS;
  for (const p of pairs) t.diagnostic(`${p.a} ${p.winsA}, ${p.b} ${p.winsB}, drawn ${p.drawn}, of ${n}; median ${p.median} ticks`);
  t.diagnostic(`${pairs.length * n} matches in ${Math.round(ms)} ms, ${(ms / (pairs.length * n)).toFixed(1)} ms each`);
  for (const p of pairs) {
    const why = `${p.a} ${p.winsA}, ${p.b} ${p.winsB} of ${n}, median ${p.median}`;
    for (const w of [p.winsA, p.winsB]) assert.ok(inside((100 * w) / n, PAIR), why);
    assert.ok(inside(p.median, PACE), why);
  }
  t.diagnostic(`share: ${Object.entries(share).map(([id, x]) => `${id} ${x.toFixed(1)}`).join(', ')}`);
  for (const [id, x] of Object.entries(share)) assert.ok(inside(x, SHARE), `${id} wins ${x.toFixed(1)}%`);
});
test('against himself nobody wins for being on the left', (t) => {
  const matches = 2 * SEEDS;
  for (const { id, left } of mirrors({ ids: ROSTER_ORDER, matches })) {
    t.diagnostic(`${id}: ${left} of ${matches}`); assert.ok(inside((100 * left) / matches, MIRROR), `${id}: ${left} of ${matches}`);
  }
});
