import { Matrix4, Quaternion, Vector3 } from '../../../vendor/three.js';

// What hangs over a skirt (`over` in models/), as the end of a cloak behind the back, lies on it and does not go through it. The skirt is seen here as the lines
// of its flaps, from the belt down to the hem, with the cloth going straight from each to the next, over a cut too: cut by a level plane that is a ring.
// Everything here is in the place of the belt, as in skirt.js: y goes along the line round which the skirt hangs.
const cross = (ax, az, bx, bz) => ax * bz - az * bx;

// `lines`: for each flap a list of points, from the belt down. Returns (p, way) => how far `p` is out of the skirt, less than 0: it is in it; `way` is then the way out from there.
// The skirt does not end from one place to the next at the belt and at the hem, or what hangs there would jump: by as much as `p` is past the end it may be farther in.
function outOf(lines) {
  const n = lines.length, x = new Float64Array(n), z = new Float64Array(n), past = new Float64Array(n); // where the ring at the height of `p` goes through each line, and how far past the end of that one it is
  const nearest = (p, i, k) => { const ax = x[k] - x[i], az = z[k] - z[i], l = ax * ax + az * az; return l ? Math.max(0, Math.min(1, ((p.x - x[i]) * ax + (p.z - z[i]) * az) / l)) : 0; }; // between `i` and `k`: how much of the way to `k`
  return (p, way) => {
    for (let i = 0; i < n; i++) {
      const line = lines[i]; let j = 1; while (j < line.length - 1 && line[j].y >= p.y) j++;
      const a = line[j - 1], b = line[j], s = p.y >= a.y ? 0 : p.y <= b.y ? 1 : (a.y - p.y) / (a.y - b.y);
      x[i] = a.x + s * (b.x - a.x); z[i] = a.z + s * (b.z - a.z); past[i] = Math.abs(a.y + s * (b.y - a.y) - p.y);
    }
    // In it: out past the piece that is before it, seen from the middle.
    let before = false;
    for (let i = 0; i < n && !before; i++) {
      const k = (i + 1) % n, turn = cross(x[i], z[i], x[k], z[k]); if (cross(x[i], z[i], p.x, p.z) * turn < 0 || cross(p.x, p.z, x[k], z[k]) * turn < 0 || p.x * (x[i] + x[k]) + p.z * (z[i] + z[k]) <= 0) continue;
      before = true; way.set(z[k] - z[i], 0, x[i] - x[k]).normalize(); if (way.x * x[i] + way.z * z[i] < 0) way.negate();
      const far = (p.x - x[i]) * way.x + (p.z - z[i]) * way.z; if (far < 0) return far + past[i] + nearest(p, i, k) * (past[k] - past[i]);
    }
    if (!before) return Infinity;
    // Out of it: away from the nearest place of all the ring, so that nothing jumps at its corners (and not by Math.hypot, which makes a list of what it is given at each call).
    let far = Infinity, more = 0;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, part = nearest(p, i, k), dx = p.x - x[i] - part * (x[k] - x[i]), dz = p.z - z[i] - part * (z[k] - z[i]), d = Math.sqrt(dx * dx + dz * dz);
      if (d < far && d > 1e-6) { far = d; more = past[i] + part * (past[k] - past[i]); way.set(dx / d, 0, dz / d); }
    }
    return far + more;
  };
}
// The lines of the skirt whose rods are in `rings`, one ring under the other, and where they are now: `back` goes to the place of the belt.
const linesOf = (rings) => rings[0].map(() => [...rings, null].map(() => new Vector3()));
function see(lines, rings, bones, back) {
  rings.forEach((rods, j) => rods.forEach((r, i) => { lines[i][j].setFromMatrixPosition(bones[r.id].matrixWorld).applyMatrix4(back); }));
  rings.at(-1).forEach((r, i) => { lines[i].at(-1).copy(r.axis).multiplyScalar(r.long * r.reach).applyMatrix4(bones[r.id].matrixWorld).applyMatrix4(back); });
}

// What is read from the mesh, in its rest pose. `rings`: the rods of the skirt, `rods`: those of what hangs over it, `points`: from followers(), `middle`: that of the belt.
// For each rod the places of its cloth that are tried, `at` in its own place: of six parts, two along it and three across, the one nearest to the skirt; and `room`, how far out of the lines
// of the skirt it has to be: as far as the folds go out from them, or as at rest if it is nearer there: nothing pushes it then.
export function measureDrape({ bones, points, rings, rods, middle }) {
  const lines = linesOf(rings), back = new Matrix4().makeTranslation(middle.clone().negate()), out = outOf(lines), way = new Vector3(); see(lines, rings, bones, back);
  const own = (id) => points[id].filter(([, w]) => w > 0.5).map(([p]) => ({ at: p, room: out(bones[id].localToWorld(p.clone()).applyMatrix4(back), way) })).filter(({ room }) => room < Infinity);
  const folds = rings.flat().flatMap((r) => own(r.id)).reduce((most, { room }) => Math.max(most, room), 0);
  const tries = rods.map(({ id, axis }) => {
    const across = new Vector3(1, 0, 0).applyQuaternion(bones[id].getWorldQuaternion(new Quaternion()).invert()); across.addScaledVector(axis, -across.dot(axis)).normalize();
    const all = own(id).filter(({ at }) => at.dot(axis) > 0), long = Math.max(...all.map(({ at }) => at.dot(axis))), wide = all.map(({ at }) => at.dot(across)), from = Math.min(...wide), width = Math.max(...wide) - from, parts = [];
    for (const one of all) { const i = 3 * Math.min(1, Math.floor((2 * one.at.dot(axis)) / long)) + Math.min(2, Math.floor((3 * (one.at.dot(across) - from)) / width)); if (!parts[i] || one.room < parts[i].room) parts[i] = one; }
    return parts.filter(Boolean).map(({ at, room }) => ({ at, room: Math.min(room, folds) }));
  });
  return { rings, tries };
}

// For one who fights. A tick makes nothing new. `belt`: that of the skirt, from createSkirt.
export function createDrape({ rings, tries }, bones, belt) {
  const lines = linesOf(rings), out = outOf(lines), local = new Vector3();
  return {
    tries,
    see() { see(lines, rings, bones, belt.back); }, // once the skirt has swung
    // How far `p`, on the stage, has to go along `way` to have its `room`, in lengths of the file; 0: it has it.
    short(p, room, way) { const far = out(local.copy(p).applyMatrix4(belt.back), way); if (far >= room) return 0; way.applyQuaternion(belt.turned); return room - far; },
  };
}
