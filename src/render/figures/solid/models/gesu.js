import { ARMS, LEGS, row, SKULL, THIGHS, TRUNK } from './parts.js';

// Long hair: it lies on the chest and on the shoulders.
const LOCK = { from: 'head', clear: [SKULL, TRUNK, ...ARMS], rods: [
  { period: 45, damping: 0.45, follow: 0.85, limit: 30 }, { period: 58, damping: 0.38, follow: 0.7, limit: 45 }, { period: 64, damping: 0.35, follow: 0.6, limit: 50 }] };
const SHINS = LEGS.slice(2);
export const gesu = {
  file: 'gesu.glb',
  dye: { own: '#d9ceb6', other: '#27458f' }, // tunic and trousers; the mantle keeps its red
  shown: 27, waist: 50,
  // His shoulders are those of the drawing, so the guard is the one of the game. Who blocks has his fists 8 units lower: the elbows hang and the eyes are in sight.
  holds: { guard: { bent: 1, lower: 0 }, cover: { bent: 1, lower: 8 }, hurt: { bent: 0.8, lower: 0 } },
  chains: {
    hairF: { bones: row('hairF', 3), ...LOCK }, hairB: { bones: row('hairB', 3), ...LOCK }, hairN: { bones: row('hairN', 3), ...LOCK },
    // the tunic, down to the ankles: open in front, and a slit on each side. The thighs push the upper half of a flap, the shins the lower one, that hangs from it at the knee
    hem: { bones: row('hem', 10), from: 'hips', ring: true, cuts: [['hem_10', 'hem_1'], ['hem_3', 'hem_4'], ['hem_7', 'hem_8']], clear: THIGHS, rods: [{ period: 42, damping: 0.4, follow: 0, limit: 80 }] },
    hemL: { bones: row('hemL', 10), from: 'hem', ring: true, clear: SHINS, rods: [{ period: 42, damping: 0.5, follow: 0, limit: 120 }] },
    sleeveF: { bones: ['sleeveF_1'], from: 'armF_l', clear: [], rods: [{ period: 40, damping: 0.5, follow: 0.7, limit: 35 }] }, sleeveB: { bones: ['sleeveB_1'], from: 'armB_l', clear: [], rods: [{ period: 40, damping: 0.5, follow: 0.7, limit: 35 }] },
    // the end of the cloak, that hangs behind his left shoulder
    mantle: { bones: row('mantle', 4), from: 'torso', over: 'hem', clear: [TRUNK, ...ARMS, ...LEGS], rods: [{ period: 60, damping: 0.45, follow: 0.5, limit: 50 }, { period: 60, damping: 0.4, follow: 0.4, limit: 60 }] },
  },
};
