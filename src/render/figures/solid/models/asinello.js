import { LEGS, row } from './parts.js';

// Long ears that stand up: stiff at the root, the upper half swings behind. A thin tail with a heavy tuft at its end.
const EAR = { from: 'head', clear: [], rods: [{ period: 42, damping: 0.3, follow: 1, limit: 16 }, { period: 52, damping: 0.25, follow: 1, limit: 30 }] };
export const asinello = {
  file: 'asinello.glb',
  dye: { own: '#bc9f77', other: '#8a55b8' }, // the waistcoat; the trousers keep their brown
  shown: 27, waist: 50,
  // his fists under the long muzzle in guard, before it when he blocks: in neither are they in it
  holds: { guard: { bent: 0.85, lower: 14 }, cover: { bent: 0.85, lower: 4 }, hurt: { bent: 0.6, lower: 0 } },
  chains: {
    earF: { bones: row('earF', 2), ...EAR }, earB: { bones: row('earB', 2), ...EAR },
    tail: { bones: row('tail', 3), from: 'hips', clear: LEGS, rods: [{ period: 60, damping: 0.35, follow: 0.6, limit: 45 }, { period: 70, damping: 0.3, follow: 0.4, limit: 50 }, { period: 80, damping: 0.3, follow: 0.3, limit: 55 }] },
  },
};
