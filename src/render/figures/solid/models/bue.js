import { row, THIGHS } from './parts.js';

// The ear of an ox stands out to the side and hangs a little: a short stiff leaf.
const EAR = { from: 'head', clear: [], rods: [{ period: 60, damping: 0.3, follow: 0.9, limit: 28 }] };
export const bue = {
  file: 'bue.glb',
  dye: { own: '#a96a45', other: '#8d99ad' }, // the whole hide: his double is grey
  shown: 27, waist: 50,
  // shoulders wider than those of the drawing, as Babbo's; the fists stay out of his muzzle, crouched too, and in the block they are under his chin
  holds: { guard: { bent: 0.7, lower: 14 }, cover: { bent: 0.65, lower: 6 }, hurt: { bent: 0.6, lower: 0 } },
  chains: {
    belly: { bones: ['belly'], from: 'torso', body: true, clear: [], rods: [{ period: 21, damping: 0.28, follow: 1, limit: 7 }] },
    earF: { bones: ['earF_1'], ...EAR }, earB: { bones: ['earB_1'], ...EAR },
    // the skirt of fur: four panels of two flaps each, front, his left, back, his right
    hem: { bones: row('hem', 8), from: 'hips', ring: true, cuts: [['hem_1', 'hem_2'], ['hem_3', 'hem_4'], ['hem_5', 'hem_6'], ['hem_7', 'hem_8']], clear: THIGHS, rods: [{ period: 42, damping: 0.4, follow: 0.35, limit: 85 }] },
  },
};
