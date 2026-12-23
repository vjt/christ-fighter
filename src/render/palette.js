import { CLOTHES, dressed } from '../data/clothes.js';

// What the two of a match wear, which only who draws it knows: by match, the sets that they have chosen (data/clothes.js). Of a match that is not here nobody has chosen.
const chosen = new WeakMap(), idsOf = (state) => state.fighters.map((f) => f.charId);
export const wear = (state, picked) => { chosen.set(state, picked); };
// The number of his set: against his double the second never has that of the first.
export const setOf = (state, idx) => dressed(idsOf(state), chosen.get(state))[idx];
export const colorOf = (state, idx) => CLOTHES[state.fighters[idx].charId][setOf(state, idx)].color;
export const isDouble = (state, idx) => idx === 1 && state.fighters[0].charId === state.fighters[1].charId; // the second of two of the same
