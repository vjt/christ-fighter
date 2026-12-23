import { LEGS, row } from './parts.js';

// Long ears that stand up: stiff at the root, the upper half swings behind. A thin tail with a heavy tuft at its end:
// the air holds it more than it swings, so in a walk it comes up over some eight ticks to where it trails, and is no whip.
const EAR = { from: 'head', clear: [], rods: [{ period: 42, damping: 0.3, follow: 1, limit: 16 }, { period: 52, damping: 0.25, follow: 1, limit: 30 }] };
export const asinello = {
  file: 'asinello.glb',
  dye: { own: '#5d5855', other: '#cfc8bc' }, // the whole hide: his double is white. Muzzle, eyes, mane, hooves and clothes keep their colours
  shown: 27, waist: 50,
  // his hands are not lowered: his long muzzle hangs where they would go
  holds: { guard: { bent: 0.75, lower: 0 }, cover: { bent: 0.85, lower: 4 }, hurt: { bent: 0.6, lower: 0 } },
  chains: {
    earF: { bones: row('earF', 2), ...EAR }, earB: { bones: row('earB', 2), ...EAR },
    tail: { bones: row('tail', 3), from: 'hips', clear: LEGS, rods: [{ period: 10, damping: 0.32, follow: 0, limit: 45 }, { period: 9, damping: 0.26, follow: 0, limit: 50 }, { period: 8, damping: 0.2, follow: 0, limit: 55 }] },
  },
};
