import { row, THIGHS, TRUNK } from './parts.js';

// The tails of the jacket: thick wool, open in front and with a slit behind. A cloth stays behind who walks by 2 x damping x his way in a tick / (2 pi / period): with the springs of a coat the tail behind him stood out by
// 24 degrees for as long as he walked, and now by about 12. The two before him go where his thighs lift them, and there a stiffer one turns over in a tick when he crouches.
const BEHIND = { period: 16, damping: 0.3, follow: 0.25, limit: 80 }, BEFORE = { period: 20, damping: 0.35, follow: 0.25, limit: 80 };
export const germano = {
  file: 'germano.glb',
  light: [0.286, 0.053, 0.691], // the jacket, the trousers, the shirt
  shown: 27, waist: 50,
  holds: { guard: { bent: 0.75, lower: 8 }, cover: { bent: 0.85, lower: 0 }, hurt: { bent: 0.6, lower: 0 } },
  chains: {
    hem: { bones: row('hem', 8), from: 'hips', ring: true, clear: THIGHS, cuts: [['hem_8', 'hem_1'], ['hem_4', 'hem_5']], rods: [BEFORE, BEFORE, BEHIND, BEHIND, BEHIND, BEHIND, BEFORE, BEFORE] },
    tie: { bones: row('tie', 3), from: 'torso', clear: [TRUNK], rods: [{ period: 30, damping: 0.35, follow: 0.9, limit: 7 }, { period: 40, damping: 0.33, follow: 0.85, limit: 9 }, { period: 50, damping: 0.3, follow: 0.8, limit: 12 }] },
  },
};
