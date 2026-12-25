import { row, TRUNK } from './parts.js';

export const mario = {
  file: 'mario.glb',
  light: [0.591, 0.077, 0.746], // the cardigan, the trousers, the shirt
  shown: 27, waist: 50,
  home: [0.32, -0.92, 0.17], // for the clog on the head his near arm goes once all the way round: with the way of the others the skin of that shoulder would follow it, and stay wrung
  // In guard the near fist is a little lower than where the game has it: there it would be before the chin.
  holds: { guard: { bent: 0.75, lower: 4 }, cover: { bent: 0.8, lower: -2 }, hurt: { bent: 0.6, lower: 0 } },
  chains: {
    belly: { bones: ['belly'], from: 'torso', body: true, clear: [], rods: [{ period: 21, damping: 0.28, follow: 1, limit: 7 }] },
    tie: { bones: row('tie', 3), from: 'torso', clear: [['belly', null], TRUNK], rods: [{ period: 30, damping: 0.35, follow: 1, limit: 0 }, { period: 40, damping: 0.33, follow: 0.9, limit: 9 }, { period: 50, damping: 0.3, follow: 0.85, limit: 12 }] }, // the first piece, from the knot to the belly, lies on the chest and does not swing: with 7 degrees the shirt came through it at every step
  },
};
