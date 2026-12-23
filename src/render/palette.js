import { getChar } from '../data/roster.js';

// What the two of a match wear, which only who draws it knows: by match, the set of each, 0 as he came. `picked`: those that were chosen for them. `worn`: those that they have on: who goes
// without his clothes, because they did not come, has on the first, and all that is of his colour is of those too.
const all = new WeakMap(), of = (state) => { if (!all.has(state)) wear(state); return all.get(state); };
export const SETS = 4;
// Two of the same in the same set would be one: the second wears the next one, but where nobody sees what he wears (null).
export function dressed([a, b], picked = []) {
  const [one, two] = [0, 1].map((i) => (picked[i] > 0 && picked[i] < SETS ? Number(picked[i]) : 0));
  return [one, a === b && one === two && picked[1] !== null ? (one + 1) % SETS : two];
}
export const wear = (state, wanted) => { const picked = dressed(state.fighters.map((f) => f.charId), wanted); all.set(state, { picked, worn: picked }); };
export const pickedOf = (state) => of(state).picked;
export const setsOf = (state) => of(state).worn;
export const settle = (state, has) => { const one = of(state); one.worn = one.picked.map((set, i) => (has(state.fighters[i].charId, set) ? set : 0)); }; // `has(id, set)`: whether he has it on
export const setOf = (state, idx) => setsOf(state)[idx];
export const PLATES = {}; // by character, the colours of his other sets: they come with the cloth (dyes.js)
export const colorIn = (id, set) => PLATES[id]?.[set - 1] ?? getChar(id).skin.color;
export const colorOf = (state, idx) => colorIn(state.fighters[idx].charId, setOf(state, idx));
export const isDouble = (state, idx) => idx === 1 && state.fighters[0].charId === state.fighters[1].charId; // the second of two of the same
