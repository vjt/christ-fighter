import { Matrix4, Vector3 } from '../../../vendor/three.js';

// What the bones of a model carry, read from its mesh: nothing of its size is written in the code.

// The bones by name, and where a joint is.
export function named(model) {
  const out = {}; model.traverse((o) => { if (o.name && !(o.name in out)) out[o.name] = o; });
  return out;
}
export const placeOf = (bone) => new Vector3().setFromMatrixPosition(bone.matrixWorld);

// The points that follow each bone, in the place of that bone: { id: [[point, weight]] }.
export function followers(model) {
  const out = {};
  model.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const { position, skinIndex, skinWeight } = m.geometry.attributes, into = m.skeleton.boneInverses.map((inv) => new Matrix4().multiplyMatrices(inv, m.bindMatrix));
    const { bones } = m.skeleton, named = (id) => bones.findIndex((b) => b.name === id), halves = bones.map(({ name }) => (/^swing/.test(name) ? ['torso', `twist${name.at(-1)}_1`].map(named) : null)); // what follows half of the swing of an arm is half of the trunk, half of the arm
    for (let i = 0; i < position.count; i++) {
      const on = new Map(), add = (j, w) => on.set(j, (on.get(j) ?? 0) + w);
      for (let k = 0; k < 4; k++) { const w = skinWeight.getComponent(i, k), j = skinIndex.getComponent(i, k); if (w > 0) { if (halves[j]) halves[j].forEach((x) => add(x, w / 2)); else add(j, w); } }
      for (const [j, w] of on) (out[bones[j].name] ??= []).push([new Vector3().fromBufferAttribute(position, i).applyMatrix4(into[j]), w]);
    }
  });
  return out;
}
// The lowest place of the mesh that each of the bones `ids` moves, by a fifth or more: with two thighs, where the trunk ends. In the rest pose, how high it is. (By a twentieth or by three tenths it is nearly the same place.)
export function lowest(model, ids) {
  let low = Infinity; const p = new Vector3();
  model.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const { position, skinIndex, skinWeight } = m.geometry.attributes, wanted = ids.map((id) => m.skeleton.bones.findIndex((b) => b.name === id));
    for (let i = 0; i < position.count; i++) if (wanted.every((j) => { let w = 0; for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === j) w += skinWeight.getComponent(i, k); return w >= 0.2; })) low = Math.min(low, p.fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld).y);
  });
  return low;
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
  const none = [0, 0, 0], wide = [0, 0, 0]; // the same three numbers every time: the arms ask many times a tick
  return (y) => {
    const t = (y / long) * SLICES - 0.5, i = Math.floor(t), u = t - i, a = rows[i] || none, b = rows[i + 1] || none;
    for (let j = 0; j < 3; j++) wide[j] = a[j] * (1 - u) + b[j] * u;
    return wide;
  };
}

// The surface round a bone that ends at `tip`: how far it goes from the line of the bone, by place along it and by side. Returns (point in the place of the
// bone) => that distance. Between two places, and between two sides, it goes by degrees.
export function surfaceOf(list, tip, ALONG = 8, ROUND = 16) {
  const long = tip.length(), axis = tip.clone().normalize(), front = new Vector3(0, 0, 1).addScaledVector(axis, -axis.z).normalize(), left = new Vector3().crossVectors(axis, front);
  const d = new Vector3(), spot = new Float64Array(2); // where a point is, along the bone and round it: asked for many times a tick, so nothing is made for it
  const find = (p) => {
    const along = p.dot(axis); d.copy(p).addScaledVector(axis, -along);
    spot[0] = (along / long) * ALONG; spot[1] = ((Math.atan2(d.dot(left), d.dot(front)) / (2 * Math.PI) + 1) * ROUND) % ROUND;
  };
  const far = new Float64Array(ALONG * ROUND); // one place along the bone after the other
  for (const [p, w] of list) {
    if (w < 0.5) continue; find(p); const row = Math.floor(spot[0]) * ROUND; if (row < 0 || row >= far.length) continue;
    // A mesh has points just at its front, its back and its sides: on the edge between two sides they are of both, or its mirror image would not be the same.
    for (const j of [Math.floor(spot[1]), Math.ceil(spot[1] + ROUND - 1) % ROUND]) far[row + j] = Math.max(far[row + j], d.length());
  }
  // a side with no point of its own takes from the nearest that has one, on both sides of it alike
  for (let row = 0; row < far.length; row += ROUND) {
    const own = far.slice(row, row + ROUND);
    for (let j = 0; j < ROUND; j++) for (let n = 1; !far[row + j] && n <= ROUND / 2; n++) far[row + j] = Math.max(own[(j + n) % ROUND], own[(j + ROUND - n) % ROUND]);
  }
  const skin = (p) => {
    find(p); const i = Math.floor(spot[0] - 0.5), j = Math.floor(spot[1] - 0.5), u = spot[0] - 0.5 - i, v = spot[1] - 0.5 - j;
    const row = Math.max(0, Math.min(ALONG - 1, i)) * ROUND, next = Math.max(0, Math.min(ALONG - 1, i + 1)) * ROUND, a = (j + ROUND) % ROUND, b = (j + 1) % ROUND;
    return (far[row + a] * (1 - v) + far[row + b] * v) * (1 - u) + (far[next + a] * (1 - v) + far[next + b] * v) * u;
  };
  skin.most = Math.max(...far); // it goes no farther than this
  // How far from the line of the bone the skin is, the way `way` looks (across the bone, of length 1), straight over the place `p` beside that line: of the cut across the bone there, that has a corner on each
  // side, the farthest place that is as far to the side as `p`. Past its widest corner it is as far as that corner. In the place of the bone, all of it.
  const corners = Array.from({ length: ROUND }, (_, j) => ((j + 0.5) / ROUND) * 2 * Math.PI), ahead = corners.map(Math.cos), beside = corners.map(Math.sin);
  skin.over = (p, way) => {
    const t = (p.dot(axis) / long) * ALONG - 0.5, i = Math.floor(t), u = t - i, row = Math.max(0, Math.min(ALONG - 1, i)) * ROUND, next = Math.max(0, Math.min(ALONG - 1, i + 1)) * ROUND;
    const f = way.dot(front), l = way.dot(left), x = p.dot(left) * f - p.dot(front) * l; let most = -Infinity, wide = Infinity, edge = 0, x0 = 0, h0 = 0;
    for (let j = -1; j < ROUND; j++) {
      const k = j < 0 ? ROUND - 1 : j, r = far[row + k] * (1 - u) + far[next + k] * u, x1 = r * (beside[k] * f - ahead[k] * l), h1 = r * (ahead[k] * f + beside[k] * l), off = Math.abs(x1 - x);
      if (j >= 0 && x0 > x !== x1 > x) most = Math.max(most, h0 + ((h1 - h0) * (x - x0)) / (x1 - x0));
      if (off < wide) { wide = off; edge = h1; } x0 = x1; h0 = h1;
    }
    return most > -Infinity ? most : edge;
  };
  return skin;
}

// The outer side of a skirt, in the pose the model has now. `ids`: the bones that carry it, `middle`: a point of the line it goes round. Returns (a, b), two places seen from `middle` =>
// how wide the cloth is between them, along all its folds: the length of the cut that a level plane makes through it, at their height.
export function clothRound(model, ids, middle) {
  const outer = [];
  model.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const { index, attributes: { position, skinIndex, skinWeight } } = m.geometry, mine = m.skeleton.bones.map((b) => ids.includes(b.name)), at = [];
    for (let i = 0; i < position.count; i++) {
      let w = 0; for (let k = 0; k < 4; k++) if (mine[skinIndex.getComponent(i, k)]) w += skinWeight.getComponent(i, k);
      at.push(w > 0.5 ? m.applyBoneTransform(i, new Vector3().fromBufferAttribute(position, i)).applyMatrix4(m.matrixWorld).sub(middle) : null);
    }
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((j) => at[index.getX(i + j)]); if (!a || !b || !c) continue;
      const n = new Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)); if (n.x * a.x + n.z * a.z > 0) outer.push([a, b, c]); // the others are the lining
    }
  });
  const cross = (a, b) => a.z * b.x - a.x * b.z;
  return (a, b) => {
    const y = (a.y + b.y) / 2, sense = Math.sign(cross(a, b)); let sum = 0;
    for (const t of outer) {
      const ends = t.flatMap((u, j) => { const v = t[(j + 1) % 3]; return u.y > y === v.y > y ? [] : [u.clone().lerp(v, (y - u.y) / (v.y - u.y))]; });
      if (!ends.length) continue;
      const [p, q] = ends; let from = 0, to = 1; // of the way from `p` to `q`: what lies between the upright planes through the two places
      for (const [u, v] of [[cross(a, p), cross(a, q)], [cross(p, b), cross(q, b)]].map((two) => two.map((x) => x * sense))) {
        if (u < 0 && v < 0) to = 0; else if (u < 0) from = Math.max(from, u / (u - v)); else if (v < 0) to = Math.min(to, u / (u - v));
      }
      sum += Math.max(0, to - from) * p.distanceTo(q);
    }
    return sum;
  };
}

// A ball round what each bone of a mesh carries, in the place of that bone: { at, r }, by the number of the bone. A point that follows more than one bone is between the places
// where each of them alone would take it: so what holds the balls holds the skin, wherever the bones are. Read once for each mesh, however many are made of it.
const balls = new WeakMap(), bodies = new WeakMap(), once = (kept, key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); };
function ballsOf({ geometry: { attributes: { position, skinIndex, skinWeight } }, skeleton, bindMatrix }) {
  const into = skeleton.boneInverses.map((inv) => new Matrix4().multiplyMatrices(inv, bindMatrix)), out = into.map(() => null), p = new Vector3();
  const each = (f) => { for (let i = 0; i < position.count; i++) for (let k = 0; k < 4; k++) if (skinWeight.getComponent(i, k) > 0) { const j = skinIndex.getComponent(i, k); f(j, p.fromBufferAttribute(position, i).applyMatrix4(into[j])); } };
  each((j) => { const b = (out[j] ??= { low: p.clone(), high: p.clone(), r: 0 }); b.low.min(p); b.high.max(p); });
  for (const b of out) if (b) b.at = b.low.add(b.high).divideScalar(2);
  each((j) => { out[j].r = Math.max(out[j].r, p.distanceTo(out[j].at)); });
  return out;
}
// Those of one body, each with its bone; of a thing that gives shadow, one round each part of it. `way`, `wide`: how it is seen from a lantern, the way to its middle and half of how wide it is.
const seenOf = (body) => once(bodies, body, () => {
  const all = [], add = (at, r, bone) => all.push({ at, r, bone, way: new Vector3(), wide: 0 });
  body.traverse((m) => {
    if (m.isSkinnedMesh) once(balls, m.geometry, () => ballsOf(m)).forEach((b, j) => { if (b) add(b.at, b.r, m.skeleton.bones[j]); });
    else if (m.isMesh && m.castShadow) { m.geometry.computeBoundingSphere(); const { center, radius } = m.geometry.boundingSphere; add(center, radius, m); }
  });
  return all;
});

// The same, read before a lantern asks: of a model when it has come and of a thing when it is made, so that no picture of a match waits for it.
export const readBalls = (o) => { seenOf(o); };

// Where a lantern at `from` looks for shadows: a cone that holds all of `those`, bodies and things, as they are now. Its line goes into `axis`, and how far it opens
// from that line is returned. The line is between the two balls that are farthest from each other, as far from the edge of one as of the other.
export function coneOf(from, those, axis) {
  const all = those.flatMap(seenOf), edge = (b, line) => line.angleTo(b.way) + b.wide, farthest = (line) => all.reduce((a, b) => (edge(b, line) > edge(a, line) ? b : a));
  axis.set(0, 0, 0);
  for (const b of all) {
    b.way.copy(b.at).applyMatrix4(b.bone.matrixWorld).sub(from); b.wide = Math.asin(Math.min(1, (b.r * b.bone.matrixWorld.getMaxScaleOnAxis()) / b.way.length())); axis.add(b.way.normalize());
  }
  const a = farthest(axis), b = farthest(a.way), apart = a.way.angleTo(b.way);
  axis.copy(a.way).lerp(b.way, Math.max(0, Math.min(1, 0.5 + (b.wide - a.wide) / (2 * apart || 1)))).normalize();
  return edge(farthest(axis), axis);
}
