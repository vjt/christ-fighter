import { createScore } from '../sim/score.js';
import { createWords } from '../sim/words.js';

// What the player does against the computer, kept for the board: what he pressed on each tick and the seed of each match, which is all that the server needs to play it again (sim/judge.js), and the points as they come.
// A climb of the Scala Santa is one thing, match after match, until one is not won or there are no more; who tries that rung again begins another one there, with nothing. A duel is one match, and counts if it is won.
// Nothing is kept of the lessons, nor when the computer is not there, or plays for him too (flags). A match that he goes away from is no match: it is not in the climb, which waits for that rung.
export function createTape(game) {
  let run = null, now = null; // what is being played, and the match of it that goes on
  const begin = (state) => {
    const { chars: [saint, rival], cpu, seed } = state.config, { ladder } = game, level = cpu[1]; now = { state, seed, counts: !cpu[0] && !!level }; if (!now.counts) { run = null; return; }
    if (!ladder || run?.ladder !== ladder || run.over) run = { ladder, saint, level, ...(ladder ? { mode: 'ladder', from: ladder.at } : { mode: 'duel', rival }), matches: [], points: 0, over: false };
    Object.assign(now, { words: createWords(), score: createScore(state) });
  };
  const end = ({ winner }) => {
    const { mode, matches, ladder, from } = run, won = winner === 0; run.points += now.score.points; matches.push([now.seed, now.words.text]); now.ended = true;
    run.over = mode === 'duel' || !won || from + matches.length === ladder.rungs.length; run.counts = mode === 'ladder' || won;
  };
  return {
    // After every step of a match: `word` is what was pressed for it.
    hear(word, state) {
      if (now?.state !== state) begin(state);
      if (!now.counts || now.ended) return;
      now.words.add(word); now.score.see(state); if (state.phase === 'matchEnd') end(state.result);
    },
    // The points of the climb or of the duel, as long as this match is the one that is played; null if it has none.
    points: (state) => (now?.state === state && now.counts ? run.points + (now.ended ? 0 : now.score.points) : null),
    // What is over and may go on the board, until the next match begins: { mode, saint, level, from or rival, matches, points }; or null.
    get done() { return run?.over && run.counts && run.points > 0 ? run : null; },
  };
}
