import { row, TRUNK } from './parts.js';

// A thick bob down to the jaw: three short stiff locks, one at each side of the face and one at the nape. In the walk they stream back to their limits and come to rest when she stops.
// The first rods are 0.036 (nape) and 0.055 m (sides) long, and springs.js makes the period of a rod shorter by the root of its length: with damping 0.5 and period 30 the nape lost more than all its speed
// in each tick and stood at its limit for ever.
const LOCK = { from: 'head', clear: [TRUNK], rods: [{ period: 40, damping: 0.3, follow: 0.95, limit: 8 }, { period: 50, damping: 0.3, follow: 0.9, limit: 12 }] };
export const margherita = {
  file: 'margherita.glb',
  light: [0.187, 0.281, 0.027], // the jacket, the trousers, the shoes
  shown: 27, waist: 50,
  holds: { guard: { bent: 0.8, lower: 10 }, cover: { bent: 0.85, lower: 0 }, hurt: { bent: 0.6, lower: 0 } },
  chains: { hairF: { bones: row('hairF', 2), ...LOCK }, hairB: { bones: row('hairB', 2), ...LOCK }, hairN: { bones: row('hairN', 2), ...LOCK } },
};
