import { ARMS, LEGS, row, SKULL, THIGHS, TRUNK } from './parts.js';

// First numbers, before the model is there: the guard is the one of the game, because his shoulders are those of the drawing.
// Long hair: it lies on the chest and on the shoulders.
const LOCK = { from: 'head', clear: [SKULL, TRUNK, ...ARMS], rods: [
  { period: 45, damping: 0.45, follow: 0.85, limit: 30 }, { period: 58, damping: 0.38, follow: 0.7, limit: 45 }, { period: 64, damping: 0.35, follow: 0.6, limit: 50 }] };
const CLOTH = { from: 'hips', clear: LEGS, rods: [{ period: 42, damping: 0.4, follow: 0.35, limit: 80 }] };
export const gesu = {
  file: 'gesu.glb',
  dye: { own: '#e8e0d0', other: '#27458f' }, // tunic and trousers; the mantle keeps its red. `own` is that of the painted one: to be measured on his picture
  shown: 37, waist: 50,
  holds: { guard: { bent: 1, lower: 0 }, cover: { bent: 1, lower: 0 }, hurt: { bent: 0.8, lower: 0 } },
  chains: {
    hairF: { bones: row('hairF', 3), ...LOCK }, hairB: { bones: row('hairB', 3), ...LOCK }, hairN: { bones: row('hairN', 3), ...LOCK },
    // the tunic, down to the knee: a front panel (7, 8, 1, 2, 3) and a back one (4, 5, 6), with a slit on each side
    hem: { bones: row('hem', 8), ring: true, cuts: [['hem_3', 'hem_4'], ['hem_6', 'hem_7']], ...CLOTH, clear: THIGHS },
    // the loose corner of the mantle, on his right hip; it lies on the tunic and goes with it. The band across the chest goes with the trunk
    mantle: { bones: row('mantle', 2), ...CLOTH },
  },
};
