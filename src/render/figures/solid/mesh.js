import { Matrix4, Vector3 } from '../../../vendor/three.js';

// What the bones of a model carry, read from its mesh: nothing of its size is written in the code.

// The points that follow each bone, in the place of that bone: { id: [[point, weight]] }.
export function followers(model) {
  const out = {};
  model.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const { position, skinIndex, skinWeight } = m.geometry.attributes, into = m.skeleton.boneInverses.map((inv) => new Matrix4().multiplyMatrices(inv, m.bindMatrix));
    for (let i = 0; i < position.count; i++) {
      for (let k = 0; k < 4; k++) {
        const w = skinWeight.getComponent(i, k), j = skinIndex.getComponent(i, k);
        if (w > 0) (out[m.skeleton.bones[j].name] ??= []).push([new Vector3().fromBufferAttribute(position, i).applyMatrix4(into[j]), w]);
      }
    }
  });
  return out;
}
export function mean(list, f) {
  let sum = 0, all = 0;
  for (const [p, w] of list) { sum += w * f(p); all += w; }
  return sum / all;
}
// How thick the part around a bone is: the mean distance from the line to `tip`, or from the joint without it.
export function thickness(list, tip = null) {
  const axis = tip && tip.clone().normalize();
  return mean(list, (p) => (axis ? p.clone().addScaledVector(axis, -p.dot(axis)).length() : p.length()));
}

// The trunk as a pile of ovals: for each height over the hips, how far it goes to the side, forward and back. In the rest pose, from the
// line of the spine. `ids`: the bones that carry it, `bones`: those of the model, in the rest pose. Returns (height) => [side, front, back].
const SLICES = 14;
export function trunkOf(points, bones, ids, from, to) {
  const rows = Array.from({ length: SLICES }, () => [0, 0, 0]), p = new Vector3(), long = to.y - from.y;
  for (const id of ids) {
    for (const [q, w] of points[id] || []) {
      if (w < 0.3) continue;
      p.copy(q).applyMatrix4(bones[id].matrixWorld).sub(from);
      const i = Math.floor((p.y / long) * SLICES);
      if (i < 0 || i >= SLICES) continue;
      const r = rows[i]; r[0] = Math.max(r[0], Math.abs(p.x)); r[1] = Math.max(r[1], p.z); r[2] = Math.max(r[2], -p.z);
    }
  }
  return (y) => {
    const t = (y / long) * SLICES - 0.5, i = Math.floor(t), u = t - i, none = [0, 0, 0], a = rows[i] || none, b = rows[i + 1] || none;
    return a.map((x, j) => x * (1 - u) + b[j] * u);
  };
}

// The surface round a bone that ends at `tip`: how far it goes from the line of the bone, by place along it and by side. Returns (point in the place of the
// bone) => that distance. Between two places, and between two sides, it goes by degrees.
const ALONG = 8, ROUND = 16;
export function surfaceOf(list, tip, alike = false) {
  const long = tip.length(), axis = tip.clone().normalize(), e1 = new Vector3(0, 0, 1).addScaledVector(axis, -axis.z).normalize(), e2 = new Vector3().crossVectors(axis, e1), d = new Vector3();
  const where = (p) => { const t = p.dot(axis); d.copy(p).addScaledVector(axis, -t); return [(t / long) * ALONG, ((Math.atan2(d.dot(e2), d.dot(e1)) / (2 * Math.PI) + 1) * ROUND) % ROUND, d.length()]; };
  const far = Array.from({ length: ALONG }, () => new Array(ROUND).fill(0));
  for (const [p, w] of list) { if (w < 0.5) continue; const [t, a, r] = where(p), i = Math.floor(t), j = Math.floor(a); if (i >= 0 && i < ALONG) far[i][j] = Math.max(far[i][j], r); }
  // A side with no point of its own takes from its neighbours: the nearest that has one, on both sides of it alike, or (without `alike`) one after the other, each from the ones before it.
  for (const row of far) { const own = alike ? [...row] : row; for (let j = 0; j < ROUND; j++) for (let n = 1; !row[j] && n <= (alike ? ROUND / 2 : 1); n++) row[j] = Math.max(own[(j + n) % ROUND], own[(j + ROUND - n) % ROUND]); }
  const at = (i, j) => far[Math.max(0, Math.min(ALONG - 1, i))][(j + ROUND) % ROUND];
  const skin = (p) => { const [t, a] = where(p), i = Math.floor(t - 0.5), j = Math.floor(a - 0.5), u = t - 0.5 - i, v = a - 0.5 - j; return (at(i, j) * (1 - v) + at(i, j + 1) * v) * (1 - u) + (at(i + 1, j) * (1 - v) + at(i + 1, j + 1) * v) * u; };
  skin.most = Math.max(...far.flat()); // it goes no farther than this
  return skin;
}

// How wide the cloth is between two places of a skirt, at their height, along all its folds: the length of the cut that a level plane makes through its outer side. `ids`: the bones that carry
// the skirt, `middle`: a point of the line it goes round, `a`, `b`: the two places. In the pose the model has now.
const PIECES = 8; // of each side of a triangle: a cut that goes past one of the two places counts in part
export function clothBetween(model, ids, middle, a, b) {
  const y = (a.y + b.y) / 2, side = (p) => Math.atan2(p.x - middle.x, p.z - middle.z), from = side(a), turned = (x) => ((x - from) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI, to = turned(side(b));
  let sum = 0;
  model.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const { position, skinIndex, skinWeight } = m.geometry.attributes, index = m.geometry.index, mine = new Set(ids), at = [];
    for (let i = 0; i < position.count; i++) {
      let w = 0; for (let k = 0; k < 4; k++) if (mine.has(m.skeleton.bones[skinIndex.getComponent(i, k)].name)) w += skinWeight.getComponent(i, k);
      at.push(w > 0.5 ? m.applyBoneTransform(i, new Vector3().fromBufferAttribute(position, i)).applyMatrix4(m.matrixWorld) : null);
    }
    for (let i = 0; i < index.count; i += 3) {
      const t = [0, 1, 2].map((j) => at[index.getX(i + j)]);
      if (t.includes(null) || t.every((p) => p.y > y) || t.every((p) => p.y <= y)) continue;
      const n = new Vector3().crossVectors(t[1].clone().sub(t[0]), t[2].clone().sub(t[0]));
      if (n.x * (t[0].x - middle.x) + n.z * (t[0].z - middle.z) <= 0) continue; // the lining
      const [p, q] = [0, 1, 2].flatMap((j) => { const u = t[j], v = t[(j + 1) % 3]; return u.y > y === v.y > y ? [] : [u.clone().lerp(v, (y - u.y) / (v.y - u.y))]; });
      for (let j = 0; j < PIECES; j++) { const s = turned(side(p.clone().lerp(q, (j + 0.5) / PIECES))) / to; if (s >= 0 && s <= 1) sum += p.distanceTo(q) / PIECES; }
    }
  });
  return sum;
}
