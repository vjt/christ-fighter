import fs from 'node:fs';
import { GLTFLoader, Vector3 } from '../../src/vendor/three.js';

// The model of a file as the page loads it, but for its pictures: node has nothing to open them with.
export async function loadBare(file) {
  const b = fs.readFileSync(file), long = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + long).toString());
  for (const k of ['images', 'textures', 'samplers', 'materials']) delete json[k];
  for (const m of json.meshes) for (const p of m.primitives) delete p.material;
  let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const head = Buffer.from(b.subarray(0, 20)); head.writeUInt32LE(20 + text.length + b.length - 20 - long, 8); head.writeUInt32LE(text.length, 12);
  const all = Buffer.concat([head, text, b.subarray(20 + long)]);
  return (await new GLTFLoader().parseAsync(all.buffer.slice(all.byteOffset, all.byteOffset + all.length), '')).scene;
}
// Another character made of this one, to try data for which there is no file yet: what followed the bones in `drop` goes with what they hung from, `rename` gives others a new name.
export function recast(model, { drop, rename }) {
  model.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const { bones, boneInverses } = m.skeleton, kept = bones.map((b) => { while (drop.includes(b.name)) b = b.parent; return bones.indexOf(b); });
    m.skeleton.bones = kept.map((i) => bones[i]); m.skeleton.boneInverses = kept.map((i) => boneInverses[i]);
  });
  const all = []; model.traverse((o) => all.push(o));
  for (const o of all) { if (drop.includes(o.name)) o.removeFromParent(); else o.name = rename[o.name] ?? o.name; }
  return model;
}

// From `p` to the triangle `a` `b` `c` (Ericson, Real-Time Collision Detection, 5.1.5).
const ab = new Vector3(), ac = new Vector3(), ap = new Vector3(), x = new Vector3();
function far(p, a, b, c) {
  ab.subVectors(b, a); ac.subVectors(c, a); ap.subVectors(p, a); const d1 = ab.dot(ap), d2 = ac.dot(ap); if (d1 <= 0 && d2 <= 0) return p.distanceTo(a);
  ap.subVectors(p, b); const d3 = ab.dot(ap), d4 = ac.dot(ap); if (d3 >= 0 && d4 <= d3) return p.distanceTo(b);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return x.copy(a).addScaledVector(ab, d1 / (d1 - d3)).distanceTo(p);
  ap.subVectors(p, c); const d5 = ab.dot(ap), d6 = ac.dot(ap); if (d6 >= 0 && d5 <= d6) return p.distanceTo(c);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return x.copy(a).addScaledVector(ac, d2 / (d2 - d6)).distanceTo(p);
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return x.copy(b).lerp(c, (d4 - d3) / (d4 - d3 + d5 - d6)).distanceTo(p);
  const n = 1 / (va + vb + vc); return x.copy(a).addScaledVector(ab, vb * n).addScaledVector(ac, vc * n).distanceTo(p);
}
// The part of a model that follows the bones named as `which` says, as the mesh itself is bent now: its triangles, not a stiff piece in their place. `bend()` after every
// pose; then `depth(p)`: how deep the point `p` of the stage is in it, negative when it is out. It is in it where the skin goes round it (the winding number, over a half), and
// as deep as the nearest skin is far.
export function fleshOf(root, which) {
  const tris = [], bent = [], u = new Vector3(), v = new Vector3(), w = new Vector3(), n = new Vector3();
  root.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    const { index, attributes: { position, skinIndex, skinWeight } } = mesh.geometry, mine = mesh.skeleton.bones.map((b) => which.test(b.name)), at = new Map();
    const follows = (i) => { let sum = 0; for (let k = 0; k < 4; k++) if (mine[skinIndex.getComponent(i, k)]) sum += skinWeight.getComponent(i, k); return sum > 0.5; };
    const point = (i) => { if (!at.has(i)) { const p = new Vector3(); at.set(i, p); bent.push(() => mesh.applyBoneTransform(i, p.fromBufferAttribute(position, i)).applyMatrix4(mesh.matrixWorld)); } return at.get(i); };
    const flat = (t) => { const [a, b, c] = t.map((i) => new Vector3().fromBufferAttribute(position, i)); return !b.sub(a).cross(c.sub(a)).lengthSq(); }; // a triangle with no surface is no skin
    for (let i = 0; i < index.count; i += 3) { const t = [0, 1, 2].map((j) => index.getX(i + j)); if (t.every(follows) && !flat(t)) tris.push(t.map(point)); }
  });
  return {
    triangles: tris.length,
    // How far before the point `p` its skin is, as seen from the front of the stage: -Infinity where there is none.
    before({ x, y, z }) {
      let most = -Infinity;
      for (const [a, b, c] of tris) {
        const all = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y), s = ((x - a.x) * (c.y - a.y) - (c.x - a.x) * (y - a.y)) / all, t = ((b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y)) / all;
        if (s >= 0 && t >= 0 && s + t <= 1) most = Math.max(most, a.z + s * (b.z - a.z) + t * (c.z - a.z) - z);
      }
      return most;
    },
    bend() { root.updateMatrixWorld(true); for (const move of bent) move(); },
    depth(p) {
      let turns = 0, d = Infinity;
      for (const [a, b, c] of tris) {
        u.subVectors(a, p); v.subVectors(b, p); w.subVectors(c, p); const l = u.length(), m = v.length(), k = w.length();
        turns += 2 * Math.atan2(u.dot(n.crossVectors(v, w)), l * m * k + u.dot(v) * k + v.dot(w) * l + w.dot(u) * m);
        d = Math.min(d, far(p, a, b, c));
      }
      return Math.abs(turns / (4 * Math.PI)) > 0.5 ? d : -d;
    },
  };
}
