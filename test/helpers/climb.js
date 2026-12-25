import { ladderOf } from '../../src/data/roster.js';
import { createScore } from '../../src/sim/score.js';
import { createWords } from '../../src/sim/words.js';
import { playMatch } from './player.js';

const textOf = (words) => { const w = createWords(); for (const word of words) w.add(word); return w.text; };
// Somebody who plays as the computer at the level `as` climbs the Scala Santa from the rung `from`, until he does not win: what the page sends of it, and what is known of each match.
export function climb({ saint, level = 'parroco', as = 'inquisitore', seed = 1, from = 0 }) {
  const rungs = ladderOf(saint), run = { mode: 'ladder', saint, level, from, matches: [] }, all = []; let points = 0;
  for (let at = from; at < rungs.length; at++) {
    const { state, words, worth } = fought({ saint, rival: rungs[at], level, as, seed: 100 * seed + at }); points += worth; run.matches.push([state.config.seed, textOf(words)]); all.push({ state, words, worth });
    if (state.result.winner !== 0) break;
  }
  return { run, points, all, top: all.length === rungs.length - from && all.at(-1).state.result.winner === 0 };
}
export function fought({ saint, rival, level = 'parroco', as = 'inquisitore', seed = 1 }) {
  let score = null; const { state, words } = playMatch({ chars: [saint, rival], level, as, seed, see: (s) => { (score ??= createScore(s)).see(s); } });
  return { state, words, worth: score.points, duel: { mode: 'duel', saint, rival, level, matches: [[seed, textOf(words)]] } };
}
// The first of them that is as it is wanted.
export function first(make, wanted, most = 60) { for (let seed = 1; seed <= most; seed++) { const one = make(seed); if (wanted(one)) return one; } throw new Error('none of them is so'); }
