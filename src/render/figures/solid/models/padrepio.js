import { LEGS, row, THIGHS, TRUNK } from './parts.js';

// The habit is one ring of ten flaps in two halves, closed in front: its opening is under the two ends of the rope, on his left, and it has a slit on each side. It is of heavy wool: with a looser upper ring the skirt flies over his face in the kicks, and with a quicker lower one its flaps turn round on themselves.
const SHINS = LEGS.slice(2);
const SLEEVE = { clear: [], rods: [{ period: 40, damping: 0.5, follow: 0.88, limit: 50 }] }; // the mouth of a sleeve: looser than this it falls open round the raised wrist like a pocket
export const padrepio = {
  file: 'padrepio.glb',
  light: [0.054, 0.932, 0.051], // the habit, the rope, the trousers
  shown: 27, waist: 50,
  holds: { guard: { bent: 1, lower: 0 }, cover: { bent: 1, lower: 8 }, hurt: { bent: 0.8, lower: 0 } },
  chains: {
    // Short and curled: it is stiff, and its two pieces are 4 cm long, so with the springs of a long beard each would lose more than all its speed in a tick and turn round in the next.
    beard: { bones: row('beard', 2), from: 'head', arms: true, clear: [TRUNK], rods: [{ period: 30, damping: 0.28, follow: 0.97, limit: 8 }, { period: 40, damping: 0.28, follow: 0.9, limit: 14 }] },
    hem: { bones: row('hem', 10), from: 'hips', ring: true, cuts: [['hem_1', 'hem_2'], ['hem_3', 'hem_4'], ['hem_7', 'hem_8']], clear: THIGHS, rods: [{ period: 18, damping: 0.4, follow: 0, limit: 80 }] },
    hemL: { bones: row('hemL', 10), from: 'hem', ring: true, clear: SHINS, rods: [{ period: 42, damping: 0.5, follow: 0, limit: 80 }] },
    sleeveF: { bones: ['sleeveF_1'], from: 'armF_l', ...SLEEVE }, sleeveB: { bones: ['sleeveB_1'], from: 'armB_l', ...SLEEVE },
    // the two ends of the rope, that lie on the habit
    cord: { bones: row('cord', 3), from: 'hips', over: 'hem', clear: [...LEGS], rods: [{ period: 34, damping: 0.4, follow: 0.3, limit: 70 }, { period: 40, damping: 0.38, follow: 0.3, limit: 60 }, { period: 46, damping: 0.35, follow: 0.3, limit: 60 }] },
  },
};
