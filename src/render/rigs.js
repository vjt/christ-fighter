import { lowestSupport, solve } from './rig.js';
import { turnedWidth } from './skin-cutout.js';
import { layTail, settleTail } from './tail.js';

// What differs from one skeleton to another and needs trigonometry, so it cannot be data:
// `settle`, how a body rests on what is under it, `lay`, what it drags over the floor, the last thing before a
// pose is drawn, and `fit`, how it is fitted to a painted body.

// The poses are the same for everyone, the bodies are not.
// Hands and feet stay where the pose puts them, because that is where the hitboxes are; the body between
// them is fitted: wider shoulders, and a belly that lies on the floor, not in it.
const STRAIGHT = 0.999; // of the length of a limb

// Two bones of lengths a and b from `s` to `e`; `bend` is the side the joint folds to. Returns the joint.
function fold(s, e, a, b, bend) {
  const dx = e.x - s.x, dy = e.y - s.y, d = Math.hypot(dx, dy) || 1e-6;
  const along = Math.max(-a, Math.min(a, (a * a - b * b + d * d) / (2 * d))), out = Math.sqrt(a * a - along * along);
  return { x: s.x + (along * dx + bend * out * dy) / d, y: s.y + (along * dy - bend * out * dx) / d };
}
// The point nearest to `from`, on the way to `to`, that is not farther than `reach` from `e`.
function within(from, to, e, reach) {
  const fx = from.x - e.x, fy = from.y - e.y, c = fx * fx + fy * fy - reach * reach;
  if (c <= 0) return from;
  const dx = to.x - from.x, dy = to.y - from.y, a = dx * dx + dy * dy, b = fx * dx + fy * dy, q = b * b - a * c;
  const t = a && q >= 0 ? Math.min(1, Math.max(0, (-b - Math.sqrt(q)) / a)) : 1;
  return { x: from.x + t * dx, y: from.y + t * dy };
}

// `atlas.body`: { shoulder, back, front }: how far the shoulders and the two sides of the torso are from the
// spine, chest open, in rig units. `up`: how high the fighter's feet line is over the floor.
function fitLimbs(rig, segs, pose, { body, depth }, scale, up = 0) {
  const bones = Object.fromEntries(rig.bones.map((b) => [b.id, b]));
  const by = Object.fromEntries(segs.map((s) => [s.id, { ...s }])), t = by.torso;
  const n = Math.hypot(t.x2 - t.x1, t.y2 - t.y1), ux = (t.x2 - t.x1) / n, uy = (t.y2 - t.y1) / n;
  // the lowest side of the torso: its half width counts as much as the torso lies
  const low = Math.min(t.y1, t.y2) - (ux > 0 ? body.front : body.back) * turnedWidth(pose.turn.arms, depth) * scale * Math.abs(ux);
  const lift = Math.max(0, -up - low);
  for (const id of ['torso', 'head']) { by[id].y1 += lift; by[id].y2 += lift; }
  if (by.tail1) { by.tail1.x1 = by.torso.x1; by.tail1.y1 = by.torso.y1; }
  for (const side of ['F', 'B']) {
    for (const kind of by.tail1 ? ['arm'] : ['arm', 'leg']) {
      const u = by[`${kind}${side}_u`], l = by[`${kind}${side}_l`], { at } = bones[u.id];
      const a = bones[u.id].len * scale, b = bones[l.id].len * scale, own = { x: u.x1, y: u.y1 + lift }, end = { x: l.x2, y: l.y2 };
      let s = own;
      if (kind === 'arm') { // once the shoulders have crossed, for a punch, the pose has all the reach it needs
        const more = (Math.sign(at[1]) * body.shoulder - at[1]) * Math.max(0, pose.turn.arms) * scale;
        s = within({ x: own.x + more * uy, y: own.y - more * ux }, own, end, STRAIGHT * (a + b));
      }
      const mid = fold(s, end, a, b, bones[l.id].bend);
      Object.assign(u, { x1: s.x, y1: s.y, x2: mid.x, y2: mid.y }); Object.assign(l, { x1: mid.x, y1: mid.y });
    }
  }
  return segs.map((s) => by[s.id]);
}

// A pose that stands: the lower foot, or the lower hand, is on the floor. In the air the legs hang as they are.
function plant(rig, pose, { floor }) {
  if (floor < 0) return pose;
  return { ...pose, root: { dx: pose.root.dx, dy: pose.root.dy - lowestSupport(rig, solve(rig, pose)) } };
}

const OF = {
  humanoid: { settle: plant, lay: (rig, pose) => pose, fit: fitLimbs },
  serpent: { settle: (rig, pose, { floor }) => (floor < 0 ? pose : settleTail(rig, pose)), lay: (rig, pose, { floor }) => layTail(rig, pose, floor), fit: fitLimbs },
};
// `floor`: the height of the ground under the feet line, in rig units: 0 standing, negative in the air.
export const settle = (rig, pose, ctx) => OF[rig.id].settle(rig, pose, ctx);
export const lay = (rig, pose, ctx) => OF[rig.id].lay(rig, pose, ctx);
export const fit = (rig, ...args) => OF[rig.id].fit(rig, ...args);
