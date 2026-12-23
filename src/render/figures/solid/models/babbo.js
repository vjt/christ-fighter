import { row, SKULL, THIGHS, TRUNK } from './parts.js';

export const babbo = {
  file: 'babbo.glb',
  light: [0.418, 0.72, 0.024], // his red cloth, the fur, the leather
  shown: 27, // the pose says 37, but so more of the face and the belly is seen
  waist: 50, // the poses turn the shoulders of a cross by 112 over still hips
  // His shoulders are wider than those of the drawing: with the near fist where the game has it the arm would be all stretched across the chest, before the face.
  // Bent more, the elbows hang, and face and beard are in sight. Who blocks keeps his fists high. Who is hit holds his belly: where the
  // game has the near hand, on the buckle, no arm gets but through it.
  holds: { guard: { bent: 0.75, lower: 8 }, cover: { bent: 0.85, lower: 0 }, hurt: { bent: 0.6, lower: 0 } },
  chains: {
    belly: { bones: ['belly'], from: 'torso', body: true, clear: [], rods: [{ period: 21, damping: 0.28, follow: 1, limit: 7 }] },
    beard: { bones: row('beard', 3), from: 'head', arms: true, clear: [['belly', null], TRUNK], rods: [
      { period: 31, damping: 0.5, follow: 0.95, limit: 18 }, { period: 45, damping: 0.4, follow: 0.8, limit: 35 }, { period: 62, damping: 0.35, follow: 0.7, limit: 45 }] },
    hat: { bones: row('hat', 3), from: 'head', end: 'pompom', clear: [SKULL], rods: [
      { period: 48, damping: 0.5, follow: 0.9, limit: 20 }, { period: 58, damping: 0.35, follow: 0.6, limit: 45 }, { period: 67, damping: 0.3, follow: 0.45, limit: 60 }] },
    hem: { bones: row('hem', 8), from: 'hips', ring: true, clear: THIGHS, rods: [{ period: 38, damping: 0.4, follow: 0.35, limit: 80 }] },
  },
};
