import { posesOf, SHAPE, STEP } from './poses.js';

// The skeleton of the fighters and its key poses.
// Fighter-local units for a height of 200: x forward, y up, the hip at (0, 100). Angles are absolute
// degrees: 0 forward, 90 up.
// `at`: where a limb hangs from its parent, along and across the torso; the part across closes with the
// turn of the shoulders (`arms`) or of the hips (`legs`): 1 chest to the camera, 0 side on.
// `bend`: the way a joint folds, +1 counterclockwise. `foot`: from the ankle to the ball.
const { torso, head, arm, leg, shoulder, hip, foot } = SHAPE;
const limbs = (side, sign) => [
  { id: `arm${side}_u`, parent: 'torso', len: arm[0], at: [shoulder[0], sign * shoulder[1]], turn: 'arms' },
  { id: `arm${side}_l`, parent: `arm${side}_u`, len: arm[1], bend: 1 },
  { id: `leg${side}_u`, parent: 'root', len: leg[0], at: [hip[0], sign * hip[1]], turn: 'legs' },
  { id: `leg${side}_l`, parent: `leg${side}_u`, len: leg[1], bend: -1 },
  { id: `foot${side}`, parent: `leg${side}_l`, len: foot.len, foot: true },
];
const BONES = [
  { id: 'torso', parent: 'root', len: torso },
  { id: 'head', parent: 'torso', len: head },
  ...limbs('F', -1), ...limbs('B', 1),
];
// the order of the angles in the pose table
const IDS = ['torso', 'head', 'armF_u', 'armF_l', 'armB_u', 'armB_l', 'legF_u', 'legF_l', 'footF', 'legB_u', 'legB_l', 'footB'];
export const poseOf = (dx, dy, arms, legs, ...a) => ({
  root: { dx, dy }, turn: { arms, legs }, angles: Object.fromEntries(IDS.map((id, i) => [id, a[i]])),
});

// What is drawn first is behind. The mannequin's head goes with its torso.
const order = {
  dummy: ['armB_u', 'armB_l', 'legB_u', 'legB_l', 'footB', 'torso', 'legF_u', 'legF_l', 'footF', 'armF_u', 'armF_l'],
  cutout: ['armB_u', 'armB_l', 'legB_l', 'footB', 'legB_u', 'legF_l', 'footF', 'legF_u', 'torso', 'head', 'armF_u', 'armF_l'],
};

export const HUMANOID = { id: 'humanoid', root: { x: 0, y: 100 }, bones: BONES, foot, poses: posesOf(poseOf), step: STEP, order };
