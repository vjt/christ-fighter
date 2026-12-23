import { SERPENT } from '../../../data/rigs/serpent.js';
import { TAIL } from '../../../data/rigs/serpent-poses.js';
import { layTail } from '../../tail.js';

// The tail of a model on the tail of the game (render/tail.js, docs/model.md). The game lays eight bones on a flat picture: a joint is
// [x, y, z], y over the floor of the picture, which rises TAIL.tilt for each unit of depth. Here the bones of the model, more and shorter,
// go along a line through those joints in space: x to the right of the screen, y up, z toward the camera, in units of the rig as in
// puppet.js. What the game has as depth goes away from the camera, on the real floor.
//
// Between two poses the game mixes the joints, and its bones get shorter. These cannot: each of the two tails is laid by itself, the
// turn of each bone on the one before is mixed, from the hip on, and what comes out is laid on the floor.
//
// A tail lies behind her or ahead of her, and between the two it goes round her over the floor, on the far side, as a snake does: mixed as
// they are, the two would meet straight under her, where the floor is. So a tail is two things, its shape as it would lie behind her, and
// how far round the upright through her hip it is swung from there: nothing for a tail behind her, half a turn for one ahead. Both are
// mixed. The swing is nothing at the hip and grows along the tail, over as much of it as it takes to go half round, so the hips do not
// turn with it and no joint has to.
//
// A snake lies on its belly. The bones turn on each other without a twist, so they would keep the roll of the hips to the tip: when she lies on her
// side the root of the tail would lie on its side, in the floor by what it is wider than deep, and when she leans back with the tail ahead of her it
// would lie on its back. So each bone turns round its own length too, toward its belly, as much as it is near the floor and no tighter than the tail
// bends: the roll of the hips dies out along the first bones that come down. What of it is left where a bone lies lifts the joints of that bone by what
// its skin reaches further down so turned.
//
// It runs in every frame: all it counts with is in arrays that are made once.
const SPANS = TAIL.thick.length - 1, STEPS = 8; // the bones of the game, and the points of the line on each of them
const ROUND = 64; // the ways round a bone in which its skin is measured
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// What the tail of a model is, read from its file: `ids` its bones from the hip, `at` their joints in the rest pose, `points` what follows
// each (mesh.js), `size` units of the file for one of the rig. In the rest pose it hangs straight down with the belly to the front, and
// the skin between two joints is mostly of the bone that begins at the first.
export function measureTail(ids, at, points, size) {
  const own = (id) => (points[id] || []).filter(([, w]) => w >= 0.5).map(([p]) => p), most = (list, f) => list.reduce((m, p) => Math.max(m, f(p)), 0) / size;
  return {
    lens: ids.map((id, i) => (i + 1 < ids.length ? at[ids[i + 1]].distanceTo(at[id]) / size : most(own(id), (p) => -p.y))), // the last one goes as far as its skin
    deep: [...ids.map((id) => most(own(id), (p) => p.z)), 0], // how far under each joint the belly is; at the tip nothing
    // how far the skin of each bone reaches from its line, ROUND ways round it: the first toward the belly, a quarter round toward her right
    skin: Float64Array.from(ids.flatMap((id) => Array.from({ length: ROUND }, (_, k) => most(own(id), (p) => p.z * Math.cos((2 * Math.PI * k) / ROUND) - p.x * Math.sin((2 * Math.PI * k) / ROUND))))),
  };
}

// `lens`: how long each bone is, `deep`: how far the skin is under each joint and under the tip, when it lies on its belly. `skin`: how far it reaches all
// round each bone (measureTail); without it the bones are round.
export function createSerpent({ lens, deep, skin = Float64Array.from({ length: lens.length * ROUND }, (_, k) => deep[Math.floor(k / ROUND)]) }) {
  const n = lens.length, bones = SERPENT.bones.filter((b) => b.tail);
  // how near the floor each bone was laid (chain), by how much it is turned round its length toward its belly and the roll that is left to it (twist), and how much higher the joint
  // that it begins at has to be for that (lift)
  const near = new Float64Array(n), twists = new Float64Array(n), rolls = new Float64Array(n), rises = new Float64Array(n + 1), U = new Float64Array(2);
  const P = new Float64Array(3 * (SPANS + 1)), L = new Float64Array(3 * (SPANS * STEPS + 1)), T = new Float64Array(3 * (n + 1)), Q = new Float64Array(3 * (n + 1));
  const reach = Math.PI * 2 * deep[0]; // how much of the tail it takes to go half round, as tight as it bends
  const F = new Float64Array(9), H = new Float64Array(2 * (n + 1)), pelvis = new Float64Array(3), mixes = [], SWING = 2 * n; // a shape is the turns of its bones, and then its swing
  // by the way she faces: the joints that were shown last, their swing, and for which tail of the game; and the shape of the pose a mix starts from
  const sides = [0, 1].map(() => ({ Q: new Float64Array(3 * (n + 1)), swung: new Float64Array(1), shown: null, from: new Float64Array(2 * n + 1), key: null }));
  // The game lays the middle of its tail half its WIDTH over the floor; the model is less deep than wide. `own`: its half depth where the joints of the game are.
  const half = TAIL.thick.map((w) => w / 2), own = half.map((_, i) => {
    let s = i * TAIL.bone, j = 0;
    while (j < n - 1 && s > lens[j]) { s -= lens[j]; j += 1; }
    return deep[j] + (deep[j + 1] - deep[j]) * Math.min(1, s / lens[j]);
  });

  // What lay() was asked, for the functions under it: no function is made in a frame either.
  // (Numbers kept in variables that functions share are boxed anew at every write: these are in an array.)
  const A = new Float64Array(6), FLOOR = 0, X = 1, Y = 2, FACE = 3, UX = 4, UY = 5, ask = { root: null, tail: null };
  let pose = null, side = sides[0];

  // The joints of the game in space, the hip where the model has it. Where the tail lies, it lies on its own skin: lower by what it is less
  // deep than wide, as much as the game says that a point lies (tail.js, rest).
  function place(tail) {
    const face = A[FACE], x = A[X] - face * tail.at[0][0], y = A[Y] - tail.at[0][1]; // a tail that was laid with the hip elsewhere comes with the hip
    P[0] = A[X]; P[1] = A[Y]; P[2] = 0;
    for (let i = 1; i <= SPANS; i++) {
      const p = tail.at[i], high = p[1] - TAIL.tilt * p[2];
      P[3 * i] = x + face * p[0]; P[3 * i + 1] = y + high - (tail.free ? 0 : (half[i] - own[i]) * (1 - smooth((high - half[i]) / (2 * half[i] + 20)))); P[3 * i + 2] = -p[2];
    }
  }
  // A line without corners through them (Catmull-Rom, centripetal), that leaves the hip the way (ux, uy).
  function line() {
    const ux = A[UX], uy = A[UY];
    const far = Math.sqrt((P[3] - P[0]) ** 2 + (P[4] - P[1]) ** 2 + (P[5] - P[2]) ** 2), e = 3 * SPANS;
    for (let i = 0, o = 0; i < SPANS; i++) {
      const a = 3 * i, b = a + 3;
      const x0 = i ? P[a - 3] : P[0] - ux * far, y0 = i ? P[a - 2] : P[1] - uy * far, z0 = i ? P[a - 1] : P[2];
      const x3 = b < e ? P[b + 3] : 2 * P[b] - P[a], y3 = b < e ? P[b + 4] : 2 * P[b + 1] - P[a + 1], z3 = b < e ? P[b + 5] : 2 * P[b + 2] - P[a + 2];
      const x1 = P[a], y1 = P[a + 1], z1 = P[a + 2], x2 = P[b], y2 = P[b + 1], z2 = P[b + 2];
      const t1 = Math.sqrt(Math.max(1e-6, Math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2 + (z1 - z0) ** 2))), t2 = t1 + Math.sqrt(Math.max(1e-6, Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2 + (z2 - z1) ** 2))), t3 = t2 + Math.sqrt(Math.max(1e-6, Math.sqrt((x3 - x2) ** 2 + (y3 - y2) ** 2 + (z3 - z2) ** 2)));
      for (let k = i ? 1 : 0; k <= STEPS; k++, o += 3) {
        const t = t1 + ((t2 - t1) * k) / STEPS, a1 = (t1 - t) / t1, a2 = (t2 - t) / (t2 - t1), a3 = (t3 - t) / (t3 - t2), b1 = (t2 - t) / t2, b2 = (t3 - t) / (t3 - t1);
        for (let c = 0; c < 3; c++) {
          const p0 = c === 0 ? x0 : c === 1 ? y0 : z0, p1 = c === 0 ? x1 : c === 1 ? y1 : z1, p2 = c === 0 ? x2 : c === 1 ? y2 : z2, p3 = c === 0 ? x3 : c === 1 ? y3 : z3;
          const q1 = a1 * p0 + (1 - a1) * p1, q2 = a2 * p1 + (1 - a2) * p2, q3 = a3 * p2 + (1 - a3) * p3, r1 = b1 * q1 + (1 - b1) * q2, r2 = b2 * q2 + (1 - b2) * q3;
          L[o + c] = a2 * r1 + (1 - a2) * r2;
        }
      }
    }
  }
  // The joints of the model on that line, each one bone from the last as the crow flies (tail.js, walk). Past its end the line goes straight on. (A bone aimed at the end itself
  // jumped where the line is as long as the tail: the nearer the end, the less it says where to.)
  function walk() {
    const m = SPANS * STEPS;
    let x = L[0], y = L[1], z = L[2], i = 1;
    Q[0] = x; Q[1] = y; Q[2] = z;
    for (let j = 0; j < n; j++) {
      const len = lens[j];
      while (i < m && Math.sqrt((L[3 * i] - x) ** 2 + (L[3 * i + 1] - y) ** 2 + (L[3 * i + 2] - z) ** 2) < len) i += 1;
      const p = 3 * i - 3, ax = L[p + 3] - L[p], ay = L[p + 4] - L[p + 1], az = L[p + 5] - L[p + 2], ex = L[p] - x, ey = L[p + 1] - y, ez = L[p + 2] - z;
      const a = ax * ax + ay * ay + az * az, b = ax * ex + ay * ey + az * ez, c = ex * ex + ey * ey + ez * ez - len * len, t = Math.max(0, Math.min(i < m ? 1 : Infinity, (Math.sqrt(Math.max(0, b * b - a * c)) - b) / a));
      const dx = ex + t * ax, dy = ey + t * ay, dz = ez + t * az, k = len / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1);
      x += dx * k; y += dy * k; z += dz * k; Q[3 * j + 3] = x; Q[3 * j + 4] = y; Q[3 * j + 5] = z;
    }
  }

  // F is three directions square to each other: the side, the way and the front of a bone. The turn of each bone on the one before is the
  // shortest one, so it has no twist: two numbers, the angle times how much of its axis is the side and how much the front of the bone before.
  // What the first bone turns on: the way from the camera to the stage. So between a tail that lies behind her and one that lies ahead of her the
  // first bone goes round on the far side, over the floor, and not down through it; and no tail begins toward the camera, which is where this has no answer.
  const away = () => { F[0] = -1; F[1] = 0; F[2] = 0; F[3] = 0; F[4] = 0; F[5] = -1; F[6] = 0; F[7] = 1; F[8] = 0; };
  function carry(ax, ay, az, c, s, wx, wy, wz) { // F after a turn of that cosine and sine round that axis, which is square to the way; (wx, wy, wz) is the new way
    for (let o = 0; o < 9; o += 6) {
      const vx = F[o], vy = F[o + 1], vz = F[o + 2], d = (ax * vx + ay * vy + az * vz) * (1 - c);
      F[o] = vx * c + (ay * vz - az * vy) * s + ax * d; F[o + 1] = vy * c + (az * vx - ax * vz) * s + ay * d; F[o + 2] = vz * c + (ax * vy - ay * vx) * s + az * d;
    }
    F[3] = wx; F[4] = wy; F[5] = wz;
  }
  // The turn of bone i of J on F, which goes on with it: in U, as turnsOf() says.
  function bend(J, i) {
    const o = 3 * i; let dx = J[o + 3] - J[o], dy = J[o + 4] - J[o + 1], dz = J[o + 5] - J[o + 2]; const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= l; dy /= l; dz /= l;
    let ax = F[4] * dz - F[5] * dy, ay = F[5] * dx - F[3] * dz, az = F[3] * dy - F[4] * dx; const s = Math.sqrt(ax * ax + ay * ay + az * az), c = F[3] * dx + F[4] * dy + F[5] * dz;
    if (s < 1e-12) { ax = F[0]; ay = F[1]; az = F[2]; } else { ax /= s; ay /= s; az /= s; } // straight on, or straight back: then round the side
    const turn = Math.atan2(s, c);
    U[0] = turn * (ax * F[0] + ay * F[1] + az * F[2]); U[1] = turn * (ax * F[6] + ay * F[7] + az * F[8]);
    carry(ax, ay, az, c, s, dx, dy, dz);
  }
  // The turns of the bones whose joints are J, from F on.
  function turnsOf(J, out) { for (let i = 0; i < n; i++) { bend(J, i); out[2 * i] = U[0]; out[2 * i + 1] = U[1]; } }
  // And back: the joints of bones that turn so, from the hip on.
  function jointsOf(turned, J) {
    J[0] = A[X]; J[1] = A[Y]; J[2] = 0;
    for (let i = 0; i < n; i++) {
      const u = turned[2 * i], v = turned[2 * i + 1], turn = Math.sqrt(u * u + v * v), o = 3 * i;
      if (turn > 1e-12) {
        const ax = (u * F[0] + v * F[6]) / turn, ay = (u * F[1] + v * F[7]) / turn, az = (u * F[2] + v * F[8]) / turn, c = Math.cos(turn), s = Math.sin(turn);
        carry(ax, ay, az, c, s, F[3] * c + (ay * F[5] - az * F[4]) * s, F[4] * c + (az * F[3] - ax * F[5]) * s, F[5] * c + (ax * F[4] - ay * F[3]) * s);
      }
      J[o + 3] = J[o] + F[3] * lens[i]; J[o + 4] = J[o + 1] + F[4] * lens[i]; J[o + 5] = J[o + 2] + F[5] * lens[i];
    }
  }
  // Q: the bones of T laid on the floor. Each is as long as it is and keeps the way it goes over the ground; the floor takes from it only
  // what it must. (Aimed at where its end should have been, as in tail.js, a bone folds back once those before it were lifted.) No skin goes
  // under the ground, and a bone comes down no steeper than a tail that still has to come level there can: it bends no tighter than round
  // its own thickness, so from a height h it has an arc of that radius left. Without this a tail that comes straight down has a corner at the floor.
  // A bone that goes straight up or down has no way over the ground: it takes that of the next one that has, and the last ones that of the one before.
  function chain() {
    const floor = A[FLOOR];
    let kx = -A[FACE], kz = 0;
    for (let i = n; i >= 1; i--) {
      const o = 3 * i, vx = T[o] - T[o - 3], vz = T[o + 2] - T[o - 1], flat = Math.sqrt(vx * vx + vz * vz);
      if (flat > 1e-9) { kx = vx / flat; kz = vz / flat; }
      H[2 * i] = kx; H[2 * i + 1] = kz;
    }
    Q[0] = T[0]; Q[1] = T[1]; Q[2] = T[2];
    for (let i = 1; i <= n; i++) {
      const o = 3 * i, len = lens[i - 1], round = 2 * deep[i - 1], high = Q[o - 2] - floor - deep[i - 1], level = round > high ? 1 - Math.max(0, high) / round : 0;
      const up = Math.min(len, Math.max(T[o + 1] - T[o - 2], -len * Math.sqrt(1 - level * level), floor + deep[i] - Q[o - 2])), room = Math.sqrt(Math.max(0, len * len - up * up));
      near[i - 1] = level;
      Q[o] = Q[o - 3] + H[2 * i] * room; Q[o + 1] = Q[o - 2] + up; Q[o + 2] = Q[o - 1] + H[2 * i + 1] * room;
    }
  }
  // The bones of J go `by` further round the upright: the first hardly, then more and more, and whole from where a tail that bends as tight
  // as it can (chain) has gone half round. Seen from above she goes round by the far side. No bone gets longer and none steeper.
  function swing(J, by) {
    const turn = by * A[FACE];
    let along = 0, x0 = J[0], z0 = J[2];
    for (let i = 0; i < n; i++) {
      const o = 3 * i + 3, x = J[o], z = J[o + 2], part = Math.min(1, (along + lens[i] / 2) / reach);
      const c = Math.cos(turn * part), s = Math.sin(turn * part), dx = x - x0, dz = z - z0;
      J[o] = J[o - 3] + dx * c - dz * s; J[o + 2] = J[o - 1] + dx * s + dz * c;
      x0 = x; z0 = z; along += lens[i];
    }
  }
  // The shape of the tail whose joints are in Q, swung `by`.
  function shape(by, out) { if (by) swing(Q, -by); away(); turnsOf(Q, out); out[SWING] = by; }
  // The shape of a tail that the game has laid, on its own. It is ahead of her if most of it is.
  function laid(tail, out) {
    place(tail); line(); walk();
    let ahead = 0; for (let i = 0; i < n; i++) ahead += lens[i] * (Q[3 * i] + Q[3 * i + 3] - 2 * Q[0]);
    shape(ahead * A[FACE] > 0 ? Math.PI : 0, out);
  }
  // The shape of what the game asks for. Of what it has between two tails, the shapes of both, mixed.
  function solve(tail, depth) {
    const out = (mixes[depth] ??= new Float64Array(2 * n + 1));
    if (tail.was) tail = tail.was; // settled on the floor (tail.js): the game does that to joints it has mixed
    if (tail.mode === 'mix') {
      solve(tail.a, depth); const b = solve(tail.b, depth + 1);
      for (let i = 0; i <= SWING; i++) out[i] += (b[i] - out[i]) * tail.t;
    } else if (tail.mode === 'laid') { // the pose she was in when this began: as it was shown, if it was
      if (side.key !== tail) {
        if (side.shown === tail) { Q.set(side.Q); shape(side.swung[0], side.from); } else laid(tail, side.from);
        side.key = tail;
      }
      out.set(side.from);
    } else if (tail === pose.was) laid(pose.tail, out); // all of it: the game has laid it already
    else { ask.root = pose.root; ask.tail = tail; laid(layTail(SERPENT, ask, A[FLOOR]).tail, out); } // one of the table, with her hips where they are now
    return out;
  }

  // How far the skin of bone i reaches down when it lies level with its belly `roll` round its length from looking down. (A bone that is steep reaches
  // less far, but it is lifted to lie, and then it is level.)
  function under(i, roll) {
    const at = (roll * ROUND) / (2 * Math.PI), k = Math.floor(at), o = i * ROUND, a = skin[o + (((k % ROUND) + ROUND) % ROUND)];
    return a + (skin[o + ((((k + 1) % ROUND) + ROUND) % ROUND)] - a) * (at - k);
  }
  // The bones from the hips on, F being the hips: each turned on the one before (bend), and then round its own length. Its roll is how far round that the
  // belly is from looking down, counted the way a tail comes round her, by the far side: so one that lies on its back turns over the way it came, and
  // there is no jump there. (The jump is a quarter round the other way: the belly to the far side.)
  // It turns toward its belly by no more than it may bend (chain), times how near the floor it was laid. `again`: the joints were lifted for the rolls that
  // are left, and the bones keep them, as far as they are level (one that is steep has hardly a roll, and keeps its twist). As quaternions x, y, z, w in
  // `out`. Says whether a joint lies lower than the skin at it now reaches.
  function twist(out, again) {
    const face = A[FACE], floor = A[FLOOR]; let rise = false;
    for (let i = 0; i < n; i++) {
      bend(Q, i);
      const u = U[0], v = U[1], turn = Math.sqrt(u * u + v * v), h = turn > 1e-12 ? Math.sin(turn / 2) / turn : 0.5, d = Math.cos(turn / 2), o = 4 * i;
      let roll = face * Math.atan2(F[1], -F[7]), by = twists[i];
      if (again) { const off = roll - by - rolls[i]; by += (off - 2 * Math.PI * Math.round(off / (2 * Math.PI))) * (1 - F[4] * F[4]); }
      else {
        if (roll <= -Math.PI / 2) roll += 2 * Math.PI;
        const most = (lens[i] / (2 * deep[i])) * near[i]; by = twists[i] = Math.max(-most, Math.min(most, roll)); rolls[i] = roll - by;
        if (i) { rises[i] = Math.max(0, Math.max(under(i, face * rolls[i - 1]), under(i, face * rolls[i])) - Q[3 * i + 1] + floor); if (rises[i]) rise = true; }
      }
      const t = -Math.sin((face * by) / 2), e = Math.cos((face * by) / 2), c = e * e - t * t, s = -2 * e * t;
      for (let k = 0; k < 3; k++) { const side = F[k], front = F[6 + k]; F[k] = side * c + front * s; F[6 + k] = front * c - side * s; }
      out[o] = u * h * e - v * h * t; out[o + 1] = d * t; out[o + 2] = u * h * t + v * h * e; out[o + 3] = d * e;
    }
    return rise;
  }
  // Each joint of Q higher by what the skin at it needs, the bones as long as they are, and the way they go over the ground as chain() found it.
  function lift() {
    for (let i = 1; i <= n; i++) {
      const o = 3 * i, len = lens[i - 1], up = Math.max(-len, Math.min(len, Q[o + 1] + rises[i] - Q[o - 2])), room = Math.sqrt(len * len - up * up);
      Q[o] = Q[o - 3] + H[2 * i] * room; Q[o + 1] = Q[o - 2] + up; Q[o + 2] = Q[o - 1] + H[2 * i + 1] * room;
    }
  }
  function hips(qx, qy, qz, qw) {
    F[0] = 1 - 2 * (qy * qy + qz * qz); F[1] = 2 * (qx * qy + qz * qw); F[2] = 2 * (qx * qz - qy * qw);
    F[3] = -2 * (qx * qy - qz * qw); F[4] = 2 * (qx * qx + qz * qz) - 1; F[5] = -2 * (qy * qz + qx * qw); // the tail leaves the hips downward
    F[6] = 2 * (qx * qz + qy * qw); F[7] = 2 * (qy * qz - qx * qw); F[8] = 1 - 2 * (qx * qx + qy * qy);
  }
  // After lay(): the turn of each bone in the one before, the first in `hips`, as quaternions x, y, z, w one after the other in `out`.
  // (qx, qy, qz, qw): how `hips` is turned in the pose. In the file the bones of the tail are not turned in `hips` (docs/model.md).
  function turn(qx, qy, qz, qw, out) {
    hips(qx, qy, qz, qw);
    if (twist(out, false)) { lift(); hips(qx, qy, qz, qw); twist(out, true); }
  }

  return {
    joints: Q, // where they are after lay(), the hip first: for who measures
    pelvis, // the way the hips point after lay(): halfway between the back and the first bone, so the waist and the root of the tail share the bend
    // `laidPose`: as motion.js gives it. (hipX, hipY): the hip. `facing`: 1 to the right, -1 to the left. (sx, sy): the way the back points, of length one.
    // All as puppet.js counts, in units of the rig. The floor is as far under the hip as the game laid it.
    lay(laidPose, hipX, hipY, facing, sx, sy) {
      pose = laidPose; A[FLOOR] = hipY - pose.tail.at[0][1]; A[X] = hipX; A[Y] = hipY; A[FACE] = facing; A[UX] = -sx; A[UY] = -sy; side = sides[facing > 0 ? 0 : 1];
      const turned = solve(pose.was, 0);
      away(); jointsOf(turned, T); swing(T, turned[SWING]); chain();
      side.Q.set(Q); side.swung[0] = turned[SWING]; side.shown = pose.tail;
      const px = sx - (Q[3] - Q[0]) / lens[0], py = sy - (Q[4] - Q[1]) / lens[0], pz = -(Q[5] - Q[2]) / lens[0], l = Math.sqrt(px * px + py * py + pz * pz);
      pelvis[0] = l > 1e-9 ? px / l : sx; pelvis[1] = l > 1e-9 ? py / l : sy; pelvis[2] = l > 1e-9 ? pz / l : 0;
      pose = null;
    },
    turn,
    // She turns round (puppet.js): `t` of the way from the tail as it was laid for the other way she faces to the one laid for `facing`, the hips turned as in turn(). From where
    // she faces now the first is on her other side, half a turn further round her: it comes round her as every tail does that changes side, and neither through her nor the floor.
    round(facing, t, qx, qy, qz, qw, out) {
      const to = sides[facing > 0 ? 0 : 1], from = sides[facing > 0 ? 1 : 0], a = (mixes[0] ??= new Float64Array(2 * n + 1)), b = (mixes[1] ??= new Float64Array(2 * n + 1));
      A[FACE] = facing; Q.set(from.Q); shape(Math.PI - from.swung[0], a); Q.set(to.Q); shape(to.swung[0], b);
      for (let i = 0; i <= SWING; i++) a[i] += (b[i] - a[i]) * t;
      away(); jointsOf(a, T); swing(T, a[SWING]); chain();
      turn(qx, qy, qz, qw, out);
    },
  };
}
