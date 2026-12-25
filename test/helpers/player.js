import { cpuInput } from '../../src/ai/cpu.js';
import { createMatch } from '../../src/sim/match.js';
import { step } from '../../src/sim/step.js';

// Somebody who plays as the computer does at the level `as`, in the place of a person. The match does not know of him: his dice and what he remembers are his own. So what he presses is all that he leaves,
// and a replay of it gives the same match again.
export function createPlayer(as, seed = 1) {
  let rng = seed, ai = null, round = 0;
  return (state) => {
    if (state.round !== round) { ({ round } = state); ai = null; }
    const [me, him] = state.fighters, mine = { ...me, ai }, seen = { ...state, rng, fighters: [mine, him], config: { ...state.config, cpu: [as, state.config.cpu[1]] } }, word = cpuInput(seen, 0);
    ({ rng } = seen); ({ ai } = mine); return word;
  };
}

// A match of his against the computer, to its end: the state, and what he pressed on each tick. `see(state)` is called after every step.
export function playMatch({ chars, level = 'parroco', as = 'parroco', seed = 1, player = createPlayer(as, seed + 1000), see = () => {} }) {
  const state = createMatch({ chars, cpu: [null, level], seed }), words = [];
  while (state.phase !== 'matchEnd') {
    if (words.length > 60_000) throw new Error(`the match does not end: ${chars}, ${level}, ${seed}`);
    const word = player(state); words.push(word); step(state, [word, cpuInput(state, 1)]); see(state);
  }
  return { state, words };
}
