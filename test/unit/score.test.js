import test from 'node:test';
import assert from 'node:assert/strict';
import { CPU_LEVELS } from '../../src/ai/levels.js';
import { ladderOf, ROSTER_ORDER } from '../../src/data/roster.js';
import { hashState } from '../../src/sim/hash.js';
import { IN, RULES } from '../../src/sim/constants.js';
import { runReplay } from '../../src/sim/replay.js';
import { createScore, POINTS, TIMES } from '../../src/sim/score.js';
import { step } from '../../src/sim/step.js';
import { playMatch } from '../helpers/player.js';
import { HP, newFight } from '../helpers/sim.js';

// A fight on its first tick, and its points. `go(n)`: so many ticks in which nobody presses anything.
const fight = ({ chars = ['babbo', 'bue'], level = 'chierichetto' } = {}) => {
  const s = newFight({ chars, cpu: [null, level] }), score = createScore(s), go = (n = 1) => { for (let i = 0; i < n; i++) { step(s, [0, 0]); score.see(s); } }; go();
  const next = () => { while (s.phase !== 'fight' && s.phase !== 'matchEnd') go(); };
  return { s, score, go, next, takes(i, pct) { s.fighters[i].hp -= (HP(s, i) * pct) / 100; go(); }, ends(i) { s.fighters[i].hp = 0; go(); } };
};
const LEFT = (s) => POINTS.second * Math.floor(s.timer / 60);

test('a round won: its base, the health that nobody took, the seconds left, and more if nothing was taken; a round lost: only the blows that landed', () => {
  const f = fight(); f.takes(0, 30); f.takes(1, 50); assert.equal(f.score.points, 0, 'nothing before the end of the round'); f.ends(1);
  let sum = POINTS.round + 70 * POINTS.life + LEFT(f.s); assert.equal(f.score.points, sum);
  f.next(); f.takes(1, 40); f.ends(0); assert.equal(f.score.points, sum += 40 * POINTS.blows, 'what was taken in the round before does not count again');
  f.next(); f.ends(1); assert.equal(f.score.points, sum += POINTS.round + 100 * POINTS.life + LEFT(f.s) + POINTS.untouched);
  f.next(); assert.equal(f.s.result.winner, 0); assert.equal(f.s.result.fatality, null); assert.equal(f.score.points, sum + 2 * POINTS.spared, 'three rounds of five, and no finisher');
});
test('the finisher counts, and a match that is lost or drawn has nothing but its rounds', () => {
  const f = fight(); f.ends(1); f.next(); f.ends(1); const rounds = f.score.points;
  while (f.s.phase !== 'matchEnd') { const beat = f.s.phase === 'finish' && f.s.phaseTicks + 1 === RULES.FINISH_BEATS[f.s.finish.beat]; step(f.s, [beat ? IN.LIGHT : 0, 0]); f.score.see(f.s); }
  assert.ok(f.s.result.fatality); assert.equal(f.score.points, rounds + POINTS.finisher + 3 * POINTS.spared);
  const g = fight(); g.takes(1, 25); g.ends(0); g.next(); g.takes(1, 10); g.ends(0); g.next(); assert.equal(g.s.result.winner, 1); assert.equal(g.score.points, 35 * POINTS.blows);
  const d = fight(); for (let i = 0; i < 5; i++) { d.s.fighters[0].hp = 0; d.ends(1); d.next(); } assert.equal(d.s.result.winner, null); assert.equal(d.score.points, 5 * 100 * POINTS.blows);
});
test('the same match is worth twice as much to the parroco, and three times as much to the inquisitore', () => {
  assert.deepEqual(Object.keys(TIMES), Object.keys(CPU_LEVELS)); assert.deepEqual(Object.values(TIMES), [1, 2, 3]);
  const all = Object.keys(CPU_LEVELS).map((level) => { const f = fight({ level }); f.takes(0, 10); f.ends(1); return f.score.points; }); assert.deepEqual(all, [all[0], 2 * all[0], 3 * all[0]]);
});

// What nobody may earn by.
test('to rise again brings nothing, nor would to be healed: what was taken counts, not what is left', () => {
  const f = fight({ chars: ['gesu', 'bue'] }); f.ends(0); assert.equal(f.s.fighters[0].action, 'risorge'); f.go(200); assert.equal(f.s.fighters[0].hp, 250); f.ends(1);
  assert.equal(f.score.points, POINTS.round + LEFT(f.s), 'nothing for the health that he has again');
  const g = fight(); g.takes(0, 60); g.s.fighters[0].hp = HP(g.s, 0); g.go(); g.takes(0, 10); g.ends(1); assert.equal(g.score.points, POINTS.round + 30 * POINTS.life + LEFT(g.s));
  const h = fight({ chars: ['bue', 'gesu'] }); h.ends(1); h.go(200); h.takes(1, 5); h.ends(0); assert.equal(h.score.points, 100 * POINTS.blows, 'who has taken all of it once, and more: a hundred at the most');
});
test('to let the time go by brings nothing', () => {
  const worth = (wait) => { const f = fight(); f.takes(0, 20); f.go(wait); f.ends(1); return f.score.points; }, all = [0, 59, 600, 1800, 3000].map(worth);
  for (let i = 1; i < all.length; i++) assert.ok(all[i] < all[i - 1], `${all}`);
  const f = fight(); f.takes(1, 1); f.go(3700); assert.equal(f.s.wins[0], 1, 'by the time'); assert.equal(f.score.points, POINTS.round + 100 * POINTS.life + POINTS.untouched);
});
test('a round that was not needed is worth more than all that one more round could bring', () => {
  const most = POINTS.round + 100 * POINTS.life + 60 * POINTS.second + POINTS.untouched, lost = 100 * POINTS.blows, { MAX_ROUNDS, ROUNDS_TO_WIN: n } = RULES;
  const best = (rounds) => n * most + (rounds - n) * lost + POINTS.finisher + (MAX_ROUNDS - rounds) * POINTS.spared, worst = (rounds) => n * POINTS.round + (MAX_ROUNDS - rounds) * POINTS.spared;
  for (let rounds = n; rounds < MAX_ROUNDS; rounds++) assert.ok(worst(rounds) > best(rounds + 1), `${rounds} rounds: ${worst(rounds)}, one more: ${best(rounds + 1)}`);
});
test('all the saints, one against the other, on every level: the fewer the rounds the more the points, who wins has more than who loses, the numbers are round, and the points only grow, at the end of a round', (t) => {
  const seen = {}; let n = 0;
  for (const level of Object.keys(CPU_LEVELS)) for (const me of ROSTER_ORDER) for (const him of [...ladderOf(me), me]) for (const seed of [1, 2, 3]) {
    let score = null, last = 0; const see = (s) => { score ??= createScore(s); score.see(s); const { points } = score; if (points !== last) { assert.ok(points > last); assert.ok(s.events.some((e) => ['roundEnd', 'matchEnd'].includes(e.type))); last = points; } };
    const { state } = playMatch({ chars: [me, him], level, as: ['chierichetto', 'parroco', 'inquisitore'][seed % 3], seed, see }), end = state.result.winner === 0 ? state.round : 'lost', at = (seen[level] ??= {}); n += 1;
    assert.equal(last % 100, 0); assert.ok(last > 0 || state.result.winner !== 0); const [low, high] = at[end] ?? [Infinity, 0]; at[end] = [Math.min(low, last), Math.max(high, last)];
  }
  for (const [level, at] of Object.entries(seen)) {
    t.diagnostic(`${level}: ${Object.entries(at).map(([end, [low, high]]) => `${end} ${low}-${high}`).join(', ')}`);
    const won = Object.keys(at).filter((end) => end !== 'lost').sort(); assert.ok(won.length > 1); for (let i = 1; i < won.length; i++) assert.ok(at[won[i]][1] < at[won[i - 1]][0], `${level}: ${won[i]} rounds against ${won[i - 1]}`); assert.ok(at.lost[1] < at[won[0]][0]);
  }
  t.diagnostic(`${n} matches`);
});
test('the match does not know that it is counted, nor who plays it: the words alone give the same one again', () => {
  for (const seed of [1, 2, 3, 4]) {
    const chars = [ROSTER_ORDER[seed], ROSTER_ORDER[(seed + 2) % 6]]; let score = null, other = null; const { state, words } = playMatch({ chars, seed, see: (s) => { (score ??= createScore(s)).see(s); } });
    const again = runReplay({ config: { chars, cpu: [null, 'parroco'], seed }, frames: words }, (s) => { (other ??= createScore(s)).see(s); }); assert.equal(hashState(again), hashState(state)); assert.equal(other.points, score.points);
    assert.equal(hashState(runReplay({ config: { chars, cpu: [null, 'parroco'], seed }, frames: words })), hashState(state));
  }
});
