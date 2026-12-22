import { HUMANOID } from './humanoid.js';
import { posesOf, TAIL } from './serpent-poses.js';

// A woman from the hips up, a serpent from the hips down. The upper body is the
// humanoid's; the tail is a chain that hangs from the root. `width`: how thick it is at the start of a bone and at
// its end. What the tail does in a pose: see src/render/tail.js.
const upper = HUMANOID.bones.filter((b) => !b.id.startsWith('leg') && !b.foot);
const tail = TAIL.thick.slice(1).map((end, i) => ({
  id: `tail${i + 1}`, parent: i ? `tail${i}` : 'root', len: TAIL.bone, tail: true, width: [TAIL.thick[i], end],
}));
const tipFirst = tail.map((b) => b.id).reverse();
const order = {
  dummy: ['armB_u', 'armB_l', ...tipFirst, 'torso', 'armF_u', 'armF_l'],
  cutout: ['armB_u', 'armB_l', ...tipFirst, 'torso', 'head', 'armF_u', 'armF_l'],
};
const ARMS = ['torso', 'head', 'armF_u', 'armF_l', 'armB_u', 'armB_l'];
const poses = posesOf((dx, dy, arms, angles, does) => ({
  root: { dx, dy }, turn: { arms, legs: 0 }, angles: Object.fromEntries(ARMS.map((id, i) => [id, angles[i]])), tail: does,
}));

// `step`: how far she goes in half a swing of her column, as the step of the others.
export const SERPENT = { id: 'serpent', root: HUMANOID.root, step: 50, bones: [...upper, ...tail], poses, order };
