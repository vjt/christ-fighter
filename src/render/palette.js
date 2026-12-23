import { CLOTHES, dressed } from '../data/clothes.js';

// What the two of a match wear, which only who draws it knows: by match, the set of each (data/clothes.js). `picked`: those that were chosen for them; in a match that nobody has dressed nobody has chosen.
// `worn`: those that they have on. Who goes without his clothes, because they did not come, has on the first: his plate, his sparks and his coils are of those too.
const all = new WeakMap(), of = (state) => { if (!all.has(state)) wear(state); return all.get(state); };
export const wear = (state, wanted) => { const picked = dressed(state.fighters.map((f) => f.charId), wanted); all.set(state, { picked, worn: picked }); };
export const pickedOf = (state) => of(state).picked;
export const setsOf = (state) => of(state).worn;
export const settle = (state, has) => { const one = of(state); one.worn = one.picked.map((set, i) => (has(state.fighters[i].charId, set) ? set : 0)); }; // `has(id, set)`: whether he has it on, as who draws the bodies knows
export const setOf = (state, idx) => setsOf(state)[idx];
export const colorOf = (state, idx) => CLOTHES[state.fighters[idx].charId][setOf(state, idx)];
export const isDouble = (state, idx) => idx === 1 && state.fighters[0].charId === state.fighters[1].charId; // the second of two of the same
