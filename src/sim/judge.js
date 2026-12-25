import { CPU_LEVELS } from '../ai/levels.js';
import { ladderOf, ROSTER_ORDER } from '../data/roster.js';
import { runReplay } from './replay.js';
import { createScore } from './score.js';
import { wordsOf } from './words.js';

// What somebody says that he has played, played again: how many points it is worth. For the server of the board (server/scores.mjs), which believes nobody: a page sends what was pressed, never the points.
// It is here, and goes out with every build, because the rules are those of the build that was played. What comes in is of anybody: whom one fights, the computer and the numbers are all worked out here.
//   { mode: 'ladder', saint, level, from, matches }   the Scala Santa, from the rung `from` on (who has lost goes on from there with no points), until a match is not won, or there are no more of them
//   { mode: 'duel', saint, level, rival, matches }    one match, and it is won
//   matches: [[seed, words], ...], each to its last tick
// The points, or a Refused, which says why.
export class Refused extends Error {}
export const TICKS = 40_000; // of a match, at the most: twice the longest that there can be by the clock of its five rounds

const refuse = (why) => { throw new Refused(why); };
function rivalsOf({ mode, saint, rival, from = 0 }) {
  if (mode === 'duel') return ROSTER_ORDER.includes(rival) ? [rival] : refuse('nobody of that name');
  if (mode !== 'ladder') return refuse('neither a ladder nor a duel');
  const all = ladderOf(saint); return Number.isInteger(from) && from >= 0 && from < all.length ? all.slice(from) : refuse('no such rung');
}
export function judge(played) {
  const { mode, saint, level, matches } = played;
  if (!ROSTER_ORDER.includes(saint)) refuse('no such saint'); if (typeof level !== 'string' || !Object.hasOwn(CPU_LEVELS, level)) refuse('no such level');
  const rivals = rivalsOf(played); let points = 0, won = true;
  if (!Array.isArray(matches) || !matches.length || matches.length > rivals.length) refuse('too many matches, or none');
  for (const [i, match] of matches.entries()) {
    if (!won) refuse('it went on after a match that was not won');
    const [seed, text] = Array.isArray(match) ? match : [], frames = typeof text === 'string' ? wordsOf(text, TICKS) : null; if (!Number.isInteger(seed) || seed < 0 || seed > 0x7fffffff || !frames) refuse('not a match');
    let score = null, over = false;
    const { result } = runReplay({ config: { chars: [saint, rivals[i]], cpu: [null, level], seed }, frames }, (state) => { if (over) refuse('it went on after its end'); (score ??= createScore(state)).see(state); over = state.phase === 'matchEnd'; });
    if (!over) refuse('a match that has no end');
    points += score.points; won = result.winner === 0;
  }
  if (mode === 'duel' ? !won : won && matches.length < rivals.length) refuse(mode === 'duel' ? 'a duel that was not won' : 'the ladder is not over');
  return points;
}
