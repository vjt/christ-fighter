import { Matrix4, Vector3 } from '../../../vendor/three.js';
import { surfaceOf } from './mesh.js';
import { least, lowest } from './search.js';

// The head, and the arms that go round it. The poses of the game are flat: an arm that points up passes where the head is. Here it opens outward until the two have room beside each other,
// as wide as their skin is. On the screen the hand stays where the pose has it: it comes nearer or goes farther, and the elbow goes round the line from the shoulder to it.
// Nor does it stand before the face of who raises it: when the hand is up on the arm's own side of the head, or over the head, the elbow goes to that side too, until what is between the face and the
// camera is out of the outline of the head. So the near arm goes up behind the ear, and not beside the cheek. While the hand passes before the head the arm does too.
// An arm that is stretched has no way out, and goes where the least of it is in the head.
const ROWS = 16, ROUND = 32; // of the head
const BROW = 0.7;            // of the height of the head: the face is under it
const PLACES = 8, SIDES = 16; // of a piece of an arm: from each the point that is farthest out

// The points of the mesh that go with the bones `ids`, or with what hangs from them but `skip`: { at: where each of the bones has it, seen along that bone (`rest`), share: how much it follows each },
// and the triangles between them.
function skinOf(model, ids, skip, rest, at) {
  const points = [], triangles = [], seen = ids.map((id) => rest[id].clone().transpose().multiply(new Matrix4().makeTranslation(at[id].clone().negate()))), v = new Vector3();
  const whose = (b) => { while (b && !ids.includes(b.name)) b = skip.includes(b.name) ? null : b.parent; return b ? ids.indexOf(b.name) : -1; };
  model.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const { index, attributes: { position, skinIndex, skinWeight } } = m.geometry, own = [], { bones, boneInverses } = m.skeleton, mine = bones.map(whose);
    const into = bones.map((b, j) => (mine[j] < 0 ? null : seen[mine[j]].clone().multiply(b.matrixWorld).multiply(boneInverses[j]).multiply(m.bindMatrix)));
    for (let i = 0; i < position.count; i++) {
      let all = 0; for (let k = 0; k < 4; k++) if (into[skinIndex.getComponent(i, k)]) all += skinWeight.getComponent(i, k);
      if (all < 0.5) continue; // it goes with the trunk
      const p = { at: ids.map(() => new Vector3()), share: ids.map(() => 0) };
      for (let k = 0; k < 4; k++) {
        const w = skinWeight.getComponent(i, k), j = skinIndex.getComponent(i, k); if (!(w > 0) || !into[j]) continue;
        p.at[mine[j]].addScaledVector(v.fromBufferAttribute(position, i).applyMatrix4(into[j]), w); p.share[mine[j]] += w;
      }
      p.at.forEach((q, n) => { q.divideScalar(p.share[n] || 1); p.share[n] /= all; }); points.push(own[i] = p);
    }
    for (let i = 0; i < index.count; i += 3) { const [a, b, c] = [0, 1, 2].map((j) => own[index.getX(i + j)]); if (a && b && c) triangles.push([a, b, c]); }
  });
  return { points, triangles };
}

// Where the skin is farthest from the bone, in the middle of every place along it and of every side: the triangles cut level there, and the cut met in that direction.
function outsideOf(triangles, long) {
  const far = new Float64Array(ROWS * ROUND), ways = Array.from({ length: ROUND }, (_, j) => { const a = ((j + 0.5) / ROUND) * 2 * Math.PI; return new Vector3(Math.sin(a), 0, Math.cos(a)); });
  const cross = (a, b) => a.z * b.x - a.x * b.z, height = (row) => ((row + 0.5) / ROWS) * long, rowAt = (y) => (y / long) * ROWS - 0.5;
  for (const t of triangles) {
    const corners = t.map(({ at: [p] }) => p), ys = corners.map((p) => p.y);
    for (let row = Math.max(0, Math.ceil(rowAt(Math.min(...ys)))); row <= Math.min(ROWS - 1, rowAt(Math.max(...ys))); row++) {
      const y = height(row), [p, q] = corners.flatMap((u, j) => { const v = corners[(j + 1) % 3]; return u.y > y === v.y > y ? [] : [u.clone().lerp(v, (y - u.y) / (v.y - u.y))]; }); if (!q) continue;
      ways.forEach((way, j) => {
        const a = cross(way, p), b = cross(way, q), i = row * ROUND + j; if (a > 0 === b > 0) return; // the cut is on one side of it
        const met = a / (a - b); far[i] = Math.max(far[i], p.dot(way) * (1 - met) + q.dot(way) * met);
      });
    }
  }
  return [...far].map((out, i) => [ways[i % ROUND].clone().multiplyScalar(out).setY(height(Math.floor(i / ROUND))), 1]);
}

// What is measured on the mesh: `skin` of the head, `long` how high it is, and `arms`, the skin of each arm: eight numbers a point, where the upper arm has it and how much it follows that, and
// the same for the forearm.
function measure(model, arms, skip, rest, at) {
  const long = at.head_top.distanceTo(at.head), skin = surfaceOf(outsideOf(skinOf(model, ['head'], skip, rest, at).triangles, long), new Vector3(0, long, 0), ROWS, ROUND);
  return { long, skin, arms: Object.fromEntries(arms.map(([upper, lower, hand]) => {
    const far = [], pieces = [at[lower].distanceTo(at[upper]), at[hand].distanceTo(at[lower])];
    for (const p of skinOf(model, [upper, lower], [hand], rest, at).points) {
      const n = +(p.share[1] > 0.5), { x, y, z } = p.at[n], place = Math.max(0, Math.min(PLACES - 1, Math.floor((y / pieces[n]) * PLACES))), side = Math.floor((Math.atan2(x, z) / (2 * Math.PI) + 1) * SIDES) % SIDES;
      const i = (n * PLACES + place) * SIDES + side, out = Math.hypot(x, z); if (!(far[i]?.out >= out)) far[i] = { ...p, out };
    }
    return [upper, new Float64Array(far.filter(Boolean).flatMap((p) => p.at.flatMap((q, n) => [q.x, q.y, q.z, p.share[n]])))];
  })) };
}

const read = new WeakMap(); // the two who fight may have one mesh: it is measured once
// `rest`: how each bone lies in the rest pose, `at`: where its joint is there (puppet.js). `arms`: [upper, lower, hand] of each. `skip`: what hangs from the head and moves by itself.
export function createHead(model, arms, skip, rest, at) {
  let mesh; model.traverse((m) => { if (m.isSkinnedMesh) mesh ??= m.geometry; });
  if (!read.has(mesh)) read.set(mesh, measure(model, arms, skip, rest, at));
  const { long, skin, arms: skins } = read.get(mesh);
  const head = new Matrix4(), eye = new Vector3(), bones = [new Matrix4(), new Matrix4()], x = new Vector3(), y = new Vector3(), z = new Vector3(), q = new Vector3();
  // How much of an arm is in the head: the sum of the squares of how deep its points are. `first` and `second`: from the shoulder to the elbow and from there to the hand, folded round `hinge`.
  // `seen`: what is before the face counts too, as deep as it is inside the outline of the head.
  function under(list, shoulder, { first, second, hinge }, seen) {
    x.copy(hinge).negate(); q.copy(shoulder);
    for (const [n, piece] of [first, second].entries()) { bones[n].makeBasis(x, y.copy(piece).normalize(), z.crossVectors(y, hinge)).setPosition(q).premultiply(head); q.add(piece); }
    const [[ux, uy, uz, , vx, vy, vz, , wx, wy, wz, , ox, oy, oz], [ax, ay, az, , bx, by, bz, , cx, cy, cz, , ex, ey, ez]] = bones.map((m) => m.elements), most = skin.most ** 2; let sum = 0;
    for (let i = 0; i < list.length; i += 8) {
      const a = list[i], b = list[i + 1], c = list[i + 2], s = list[i + 3], d = list[i + 4], e = list[i + 5], f = list[i + 6], t = list[i + 7];
      q.y = s * (uy * a + vy * b + wy * c + oy) + t * (ay * d + by * e + cy * f + ey); if (!(q.y > 0 && q.y < long)) continue;
      q.x = s * (ux * a + vx * b + wx * c + ox) + t * (ax * d + bx * e + cx * f + ex); q.z = s * (uz * a + vz * b + wz * c + oz) + t * (az * d + bz * e + cz * f + ez);
      const before = seen && q.y < BROW * long ? q.x * eye.x + q.z * eye.z : 0; if (before > 0) { q.x -= before * eye.x; q.z -= before * eye.z; }
      const out = q.x * q.x + q.z * q.z; if (out < most) sum += Math.max(0, skin(q) - Math.sqrt(out)) ** 2;
    }
    return sum;
  }
  return {
    // Where the head is: its joint, and how it is turned. `eye`: where the camera is for the head, level with it.
    stand(joint, turn) { head.copy(turn).setPosition(joint).invert(); eye.set(head.elements[8], 0, head.elements[10]).normalize(); },
    // How far the arm `upper` opens, and then how far its elbow goes on to the arm's own side: each from 0, where it is, to 1, as far as it can. `to(x, y)`: how it folds there. An arm goes up beside
    // the head when the hand is over it; from the foot of the head to the top the rule comes in by degrees, and an arm whose hand is lower is held off by the trunk and the beard (puppet.js).
    open(upper, shoulder, to) {
      const { first, second } = to(0, 0), hand = first.add(second).add(shoulder).applyMatrix4(head), high = Math.min(1, hand.y / long); if (high <= 0) return [0, 0];
      const clear = (seen, fold) => { // and no farther than it must
        const deep = (x) => under(skins[upper], shoulder, fold(x), seen); if (!deep(0)) return 0;
        const way = lowest(deep, 0, 1), left = deep(way); return least(way, (x) => deep(x) <= left);
      };
      // It is there by degrees: with how far the hand is on that side, or with how high it is over the head.
      const side = (p) => Math.max(-1, Math.min(1, (p.x * eye.z - p.z * eye.x) / skin.most)), out = clear(false, (x) => to(x, 0)) * high, at = side(q.copy(shoulder).applyMatrix4(head));
      const much = Math.max(side(hand) * at, Math.min(1, (hand.y - long) / skin.most) * Math.abs(at)); return [out, much > 0 ? clear(true, (y) => to(out, y)) * much * high : 0];
    },
  };
}
