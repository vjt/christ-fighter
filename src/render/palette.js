import { CLOTHES, dressed } from '../data/clothes.js';

// What the two of a match wear, which only who draws it knows: by match, the set of each (data/clothes.js), of those that they `picked`. In a match that nobody has dressed nobody has chosen.
const worn = new WeakMap();
export const wear = (state, picked) => { worn.set(state, dressed(state.fighters.map((f) => f.charId), picked)); };
export const setsOf = (state) => { if (!worn.has(state)) wear(state); return worn.get(state); };
export const setOf = (state, idx) => setsOf(state)[idx];
export const colorOf = (state, idx) => CLOTHES[state.fighters[idx].charId][setOf(state, idx)];
export const isDouble = (state, idx) => idx === 1 && state.fighters[0].charId === state.fighters[1].charId; // the second of two of the same
