import { ARMS, row, TRUNK } from './parts.js';

// Her hips stay side on, with the tail: the back turns on them as far as it must.
// Head, hood and cape are one piece and need nothing here. The veil down her back hangs from the back: three bones on springs, clear of the back and of the arms.
const VEIL = { from: 'torso', clear: [TRUNK, ...ARMS], rods: [{ period: 40, damping: 0.42, follow: 0.8, limit: 30 }, { period: 52, damping: 0.36, follow: 0.65, limit: 45 }] };
export const madonna = {
  file: 'madonna.glb',
  light: [0.356, 0.423, 0.629], // bodice and scales, the scales alone, the veil
  shown: 27, waist: 90,
  // In guard her near hand lies before her breast: where the game has it, a finger was in it by a unit.
  holds: { guard: { bent: 1, lower: -2 }, cover: { bent: 1, lower: 0 }, hurt: { bent: 0.8, lower: 0 } },
  tail: row('tail', 20), // its bones from the hips on: serpent.js lays them
  chains: { veil: { bones: row('veil', 3), ...VEIL } },
};
