import { TAIL } from '../data/rigs/serpent-poses.js';

// The tail of the serpent skeleton. The simulation knows nothing of it: a pose says
// where the hip is and what the tail does, and layTail finds the angle of each bone, how much of it is seen (`short`: the
// floor has a depth, and a bone that runs away from the camera looks short) and how far away it is (`depth`: who is in
// her coils stands at 0). What a tail can do:
//   { mode: 'coil', sway }               she stands on it: -1 to 1, how much the column leans
//   { mode: 'wrap', at: [x, y], top }    round who stands at x, from y up to `top`; the rest of it lies on the floor
//   { mode: 'shape', ends }              as it is in the table, whatever is under it: the end of each bone, from the hip.
//                                        `free`: she does not stand on it: she is in the air, or on her hands
//   { mode: 'mix', a, b, t }             between two of these, or a little past one
//   { mode: 'laid', at }                 the joints as they were drawn, over the floor of then
const RING = { r: 34, x: -22 }; // the ring of the coil: its radius, and where it touches the line she stands on
const SINK = { back: 85, lean: 235 }; // low on the floor she rears like a cobra: the ring is so much farther back, and the
// column leaves the hip backward, on from the spine
const SPIRAL = 0.02; // how much of its radius the ring gains in one radian: the end of the tail comes out in front of her
const LOOSE = 60; // with less tail than this to spare the column pulls the ring straight
const HUG = { x: 34, z: 18 }; // from the middle of who is in her coils to the middle of the tail: a body is wider than deep
const DEG = 180 / Math.PI;

const clamp01 = (t) => Math.max(0, Math.min(1, t));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a * (1 - t) + b * t; // exact at both ends

const isFree = (tail) => (tail.mode === 'mix' ? isFree(tail.a) || isFree(tail.b) : !!tail.free);
export const tailOf = (rig) => rig.bones.filter((b) => b.tail);
// Half the thickness of the tail at `s` units from the hip: how high its middle is when it lies on the floor.
export function girthAt(bones, s) {
  let i = 0;
  while (i < bones.length - 1 && s > bones[i].len) { s -= bones[i].len; i += 1; }
  const { width: [a, b], len } = bones[i];
  return (a + (b - a) * clamp01(s / len)) / 2;
}

// A soft curve from p to q that leaves along u and arrives along v.
function curve(p, q, u, v, n = 40) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, a = 2 * t ** 3 - 3 * t * t + 1, b = t ** 3 - 2 * t * t + t, c = 3 * t * t - 2 * t ** 3, d = t ** 3 - t * t;
    return { x: a * p.x + b * u.x + c * q.x + d * v.x, y: Math.max(0, a * p.y + b * u.y + c * q.y + d * v.y), z: 0 };
  });
}

// The middle of the tail from the hip, `h` over the floor, as points { x, y, z }: z goes away from the camera. A
// column in a shallow S comes down on the ring and runs into it: backward on the near side, round, forward on the
// far one.
function coilLine(bones, h, length, sway) {
  const m = smooth(clamp01((length - h) / LOOSE));
  const low = 1 - smooth(clamp01(h / 95)), end = { x: (RING.x - SINK.back * low) * m, y: 0 };
  const line = curve({ x: 0, y: h }, end, { x: (30 + 22 * sway - SINK.lean * low) * m, y: -1.9 * h }, { x: -m * Math.min(37, 0.64 * h - 23), y: -(1 - m) * h });
  for (let i = 1; i <= 90; i++) { // almost twice round: more than any tail
    const a = i / 8, r = RING.r * (1 + SPIRAL * a);
    line.push({ x: end.x - r * Math.sin(a), y: 0, z: RING.r - r * Math.cos(a) });
  }
  return rest(bones, line);
}

// Where a line comes down to the floor the tail rests on its skin, not on its middle.
function rest(bones, line) {
  let s = 0;
  return line.map((p, i) => {
    if (i) s += Math.hypot(p.x - line[i - 1].x, p.y - line[i - 1].y, p.z - line[i - 1].z);
    const g = girthAt(bones, s) * smooth(clamp01(s / 40));
    return { ...p, y: p.y + g * (1 - smooth(clamp01(p.y / (2 * g + 20)))) };
  });
}

// From the hip down to the floor, along it to who stands at x, and round him: across his front first, where the tail is
// thick, and the end of it behind him.
function wrapLine(bones, h, { at: [x, y], top }, from) {
  const near = x - from - HUG.x, foot = { x: Math.min(near - 10, near * 0.45), y: 0 }, on = { x: 1.8 * (near - foot.x), y: 0 };
  const line = curve({ x: 0, y: h }, foot, { x: 0, y: -1.8 * h }, on);
  line.push(...curve(foot, { x: near, y }, on, { x: 0, y: 40 }, 12).slice(1));
  for (let i = 1; i <= 60; i++) {
    const a = i / 8;
    line.push({ x: x - from - HUG.x * Math.cos(a), y: y + (top - y) * Math.min(1.4, a / (2 * Math.PI)), z: -HUG.z * Math.sin(a) });
  }
  return rest(bones, line);
}

// Joints on a line, each one bone from the last as the crow flies.
function walk(line, lens) {
  let at = line[0], i = 1;
  return [at, ...lens.map((len) => {
    const from = at;
    for (; i < line.length; i++) {
      const p = i > 1 && at === from ? at : line[i - 1], q = line[i];
      const d = { x: q.x - p.x, y: q.y - p.y, z: q.z - p.z }, e = { x: p.x - from.x, y: p.y - from.y, z: p.z - from.z };
      const a = d.x * d.x + d.y * d.y + d.z * d.z, b = d.x * e.x + d.y * e.y + d.z * e.z, c = e.x * e.x + e.y * e.y + e.z * e.z - len * len;
      const root = b * b - a * c, t = a && root >= 0 ? (Math.sqrt(root) - b) / a : 2;
      if (t >= 0 && t <= 1) { at = { x: p.x + t * d.x, y: p.y + t * d.y, z: p.z + t * d.z }; return at; }
      at = q;
    }
    return at;
  })];
}

// The joints of the tail on the picture plane, hip first, in rig units; the floor is at `floor`.
function joints(bones, tail, hip, floor) {
  const lens = bones.map((b) => b.len);
  if (tail.mode === 'laid') return [hip, ...tail.at.slice(1).map(([x, y, z]) => ({ x, y: y + floor, z }))];
  if (tail.mode === 'mix') {
    const a = joints(bones, tail.a, hip, floor), b = joints(bones, tail.b, hip, floor);
    return a.map((p, i) => ({ x: lerp(p.x, b[i].x, tail.t), y: lerp(p.y, b[i].y, tail.t), z: lerp(p.z, b[i].z, tail.t) }));
  }
  if (tail.mode === 'shape') return [hip, ...tail.ends.map(([x, y, z]) => ({ x: hip.x + x, y: hip.y + y + TAIL.tilt * z, z }))];
  const h = hip.y - floor, line = tail.mode === 'wrap' ? wrapLine(bones, h, tail, hip.x) : coilLine(bones, h, lens.reduce((a, b) => a + b, 0), tail.sway);
  return walk(line, lens).map((p) => ({ x: hip.x + p.x, y: floor + p.y + TAIL.tilt * p.z, z: p.z }));
}

// The same joints, no farther apart than the bones are long and none of them in the floor: what cannot be where it should
// goes toward it.
function chained(bones, at, floor) {
  const out = [at[0]];
  bones.forEach((b, i) => {
    const p = out[i], vx = at[i + 1].x - p.x, vy = at[i + 1].y - p.y, k = Math.min(1, b.len / (Math.hypot(vx, vy) || 1));
    const y = Math.max(p.y + k * vy, floor + b.width[1] / 2), room = Math.sqrt(Math.max(0, b.len ** 2 - (y - p.y) ** 2));
    out.push({ x: p.x + Math.max(-room, Math.min(room, k * vx)), y, z: at[i + 1].z });
  });
  return out;
}

// The pose with an angle for every bone of the tail. `floor`: the height of the ground, in rig units: 0 standing,
// negative in the air.
export function layTail(rig, pose, floor = 0) {
  const bones = tailOf(rig), y = Math.max(rig.root.y + pose.root.dy, floor + bones[0].width[0] / 2); // the hip has a skin too
  const root = { dx: pose.root.dx, dy: y - rig.root.y }, hip = { x: rig.root.x + root.dx, y, z: 0 };
  const at = chained(bones, joints(bones, pose.tail, hip, floor), floor), angles = { ...pose.angles }, short = {}, depth = {};
  let last = -90;
  bones.forEach((b, i) => {
    const dx = at[i + 1].x - at[i].x, dy = at[i + 1].y - at[i].y, a = Math.atan2(dy, dx) * DEG;
    last = a + 360 * Math.round((last - a) / 360); // the turn nearest to the bone before
    angles[b.id] = last; short[b.id] = Math.hypot(dx, dy) / b.len; depth[b.id] = (at[i].z + at[i + 1].z) / 2;
  });
  // `was`: what it was laid from, or settled from before that. Who lays bones of his own between two tails needs both of them (figures/solid/serpent.js)
  return { ...pose, root, angles, short, depth, tail: { mode: 'laid', at: at.map((p) => [p.x, p.y - floor, p.z]), free: isFree(pose.tail) }, was: pose.tail.was || pose.tail };
}

// The lowest point of a tail, by the heights of its joints, hip first.
export const lowestOf = (bones, ys) => Math.min(...ys.map((y, i) => y - (i ? bones[i - 1].width[1] : bones[0].width[0]) / 2));

// The pose with the lowest point of the tail, or the hip, on the floor: what is between two tails that lie on it can hang over it.
// The tail sinks from the hip as far as its bones let it, and she goes down with it by what is left.
export function settleTail(rig, pose) {
  if (isFree(pose.tail)) return pose;
  const bones = tailOf(rig), laid = layTail(rig, pose), hangs = (at) => lowestOf(bones, at.map(({ y }) => y));
  const at = laid.tail.at.map(([x, y, z]) => ({ x, y, z })), over = hangs(at);
  const sunk = chained(bones, at.map((p, i) => (i ? { ...p, y: p.y - over } : p)), 0), left = hangs(sunk);
  return { ...pose, root: { dx: laid.root.dx, dy: laid.root.dy - left }, tail: { mode: 'laid', at: sunk.map((p) => [p.x, p.y - left, p.z]), was: pose.tail.was || pose.tail } };
}

// Between two tails, `t` as in blend().
export function mixTails(a, b, t) {
  if (t === 0) return a;
  if (t === 1) return b;
  if (a.mode === 'coil' && b.mode === 'coil') return { mode: 'coil', sway: lerp(a.sway, b.sway, t) };
  return { mode: 'mix', a, b, t };
}
