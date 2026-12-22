import { getChar } from '../data/roster.js';

// Two of the same saint in a fight: the second wears his other colour (`skin.alt`).
export const inAlt = (state, idx) => idx === 1 && state.fighters[0].charId === state.fighters[1].charId;
export function colorOf(state, idx) {
  const { skin } = getChar(state.fighters[idx].charId);
  return inAlt(state, idx) ? skin.alt : skin.color;
}
