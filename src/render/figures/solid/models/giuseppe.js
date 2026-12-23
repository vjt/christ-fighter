import { row, THIGHS, TRUNK } from './parts.js';

// What hangs from his belt is one ring, cut in six places. The leather apron is in front, on hem_8, _1 and _2: each carries the leather under it, and three
// tenths of all of it are shared by the three alike, which keeps it one stiff piece. Each of the others carries one thing, alone: the ends of two straps on his left hip (hem_3, _4), the ends of the apron's ties behind
// (hem_5), a long strap (hem_6) and the mallet in its loop (hem_7).
// The apron is thick leather: it lies on a thigh that lifts it and comes down with it, never far from where it lies. What else hangs from the belt is limp.
const LEATHER = { period: 16, damping: 0.3, follow: 0.35, limit: 25 }, STRAP = { period: 38, damping: 0.4, follow: 0.35, limit: 80 };

export const giuseppe = {
  file: 'giuseppe.glb',
  light: [0.184, 0.153, 0.102], // the shirt, the trousers, the apron
  shown: 27, waist: 50,
  holds: { guard: { bent: 0.75, lower: 8 }, cover: { bent: 0.85, lower: 0 }, hurt: { bent: 0.6, lower: 0 } },
  chains: {
    // a full beard down to the collar bones, in two bones: the first two rods of Babbo's. Crouched and in the block his near fist is before it, not in it
    beard: { bones: row('beard', 2), from: 'head', arms: true, clear: [TRUNK], rods: [{ period: 31, damping: 0.5, follow: 0.95, limit: 18 }, { period: 45, damping: 0.4, follow: 0.8, limit: 35 }] },
    hem: {
      bones: row('hem', 8), from: 'hips', ring: true, clear: THIGHS,
      cuts: [['hem_2', 'hem_3'], ['hem_3', 'hem_4'], ['hem_4', 'hem_5'], ['hem_5', 'hem_6'], ['hem_6', 'hem_7'], ['hem_7', 'hem_8']],
      rods: [LEATHER, LEATHER, STRAP, STRAP, STRAP, STRAP, STRAP, LEATHER],
    },
  },
};
