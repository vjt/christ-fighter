import { getChar } from '../data/roster.js';
import { RULES } from './constants.js';

// What a match against the computer is worth to who plays it, who is always the first of the two. It is read from outside, after every step, from the state and its events: the match knows nothing of it.
// Nothing is earned by making it last. What was taken from him is counted, not what he has at the end: who rises again has lost all of it once already, and who would be healed too. The seconds only go down.
// And a round that was not needed is worth more than all that one round more could bring, to who wins without a scratch: so any match in two rounds is worth more than any in three, and so on to five
// (test/unit/score.test.js). Who changes a number here keeps that true. How long the ladder is counts for nothing: a match is worth the same on any rung.
export const POINTS = {
  round: 10_000,     // a round won
  life: 100,         // in it, for each hundredth of his health that nobody took
  second: 100,       // for each second left
  untouched: 5_000,  // if nothing at all was taken from him
  blows: 100,        // a round not won: for each hundredth of the health of the other that he took
  finisher: 10_000,  // a match won: the finisher,
  spared: 90_000,    // and for each round that was not needed, of the most that there can be
};
export const TIMES = { chierichetto: 1, parroco: 2, inquisitore: 3 };

// The points of one match, from its first tick on: `see(state)` after every step.
export function createScore({ fighters, config }) {
  const all = fighters.map((f) => getChar(f.charId).stats.hp), times = TIMES[config.cpu[1]]; let points = 0, round = 0, had = all, taken = [0, 0];
  const share = (i) => Math.min(100, Math.floor((100 * taken[i]) / all[i])); // in hundredths
  return {
    get points() { return points * times; },
    see(state) {
      if (state.round !== round) { ({ round } = state); had = all; taken = [0, 0]; }
      const has = state.fighters.map((f) => f.hp); taken = taken.map((n, i) => n + Math.max(0, had[i] - has[i])); had = has;
      for (const e of state.events) {
        if (e.type === 'roundEnd') {
          points += e.winner === 0 ? POINTS.round + POINTS.life * (100 - share(0)) + POINTS.second * Math.floor(Math.max(0, state.timer) / 60) + (taken[0] ? 0 : POINTS.untouched) : POINTS.blows * share(1);
        } else if (e.type === 'matchEnd' && state.result.winner === 0) points += (state.result.fatality ? POINTS.finisher : 0) + POINTS.spared * (RULES.MAX_ROUNDS - round);
      }
    },
  };
}
