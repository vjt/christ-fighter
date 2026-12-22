import { ATLAS } from '../data/atlas/index.js';
import { rigOf } from '../data/rigs/index.js';
import { hinge } from './loose.js';
import { poseFor } from './poses.js';
import { solve } from './rig.js';
import { headTop } from './skin-cutout.js';

const HALO = 22; // rig units from the top of a head to the top of the halo over it (skin-dummy.js)
const known = new Map();

// How high somebody goes in a jump of his own: `apex` is where his feet get, `crown` how far over them the top of him is there, with ears, hat, horns and halo.
export function topsOf(char) {
  if (!known.has(char.id)) {
    const { jumpVy, gravity, h } = char.stats, k = h / 200, { unit, loose } = ATLAS[char.id];
    let apex = 0; for (let v = jumpVy; v > 0; v -= gravity) apex += v;
    const head = solve(rigOf(char), poseFor({ action: 'jump', y: apex, vy: 0, crouching: false }, char, 0), k).find((s) => s.id === 'head');
    const tips = Object.values(loose).filter((pc) => pc.on === 'head').map((pc) => { const at = hinge(pc, head, k), turn = (at.angle * Math.PI) / 180; return at.y + ((pc.len * Math.sin(turn)) / unit) * k; });
    const halo = char.skin.halo || char.skin.hat === 'halo' ? HALO : 0;
    known.set(char.id, { apex, crown: Math.max(head.y2 + (headTop(char.id) + halo) * k, ...tips) });
  }
  return known.get(char.id);
}
