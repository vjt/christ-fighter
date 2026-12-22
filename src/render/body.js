import { ATLAS } from '../data/atlas/index.js';
import { rigOf } from '../data/rigs/index.js';
import { solve } from './rig.js';
import { fit } from './rigs.js';
import { turnedWidth } from './skin-cutout.js';

// Half the width of each bone's part of the body, as it is seen in the pose.
const PLAIN = { torso: 22, head: 24, limb: 9 }; // of a mannequin
export function girthOf(char, pose, scale) {
  const atlas = ATLAS[char.id];
  return Object.fromEntries(rigOf(char).bones.map(({ id }) => {
    const r = atlas ? atlas.pieces[id].h / 2 / atlas.unit : (PLAIN[id] || PLAIN.limb);
    return [id, r * scale * (atlas && id === 'torso' ? turnedWidth(pose.turn.arms, atlas.depth) : 1)];
  }));
}

// The bones of a character in a pose, fitted to his painted body if he has one.
export function bonesOf(char, pose, scale, up = 0) {
  const rig = rigOf(char), segs = solve(rig, pose, scale), atlas = ATLAS[char.id];
  return atlas ? fit(rig, segs, pose, atlas, scale, up) : segs;
}
