export function nextRandom(state) {
  let t = (state.rng = (state.rng + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return (t ^ (t >>> 14)) >>> 0;
}
export const chance = (state, pct) => nextRandom(state) % 100 < pct;
export const randInt = (state, n) => nextRandom(state) % n;
