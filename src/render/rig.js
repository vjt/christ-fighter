// Forward kinematics (render code: trigonometry is fine here). `pose` gives absolute angles, so a
// bone's end is its start plus len * (cos, sin). A child starts where its parent ends, a limb where its
// shoulder or its hip is. `pose.short`: how much of a bone is seen when it points away from the picture plane, `pose.depth`:
// how far away from it the bone is.
export function solve(rig, pose, scale = 1) {
  const ends = { root: { x: rig.root.x + pose.root.dx, y: rig.root.y + pose.root.dy } };
  const spine = (pose.angles.torso * Math.PI) / 180, ux = Math.cos(spine), uy = Math.sin(spine);
  const out = [];
  for (const b of rig.bones) {
    let s = ends[b.parent];
    if (b.at) {
      const along = b.at[0], across = b.at[1] * pose.turn[b.turn];
      s = { x: s.x + along * ux + across * uy, y: s.y + along * uy - across * ux };
    }
    const a = (pose.angles[b.id] * Math.PI) / 180, len = b.len * (pose.short?.[b.id] ?? 1);
    const e = { x: s.x + len * Math.cos(a), y: s.y + len * Math.sin(a) };
    ends[b.id] = e;
    out.push({ id: b.id, x1: s.x * scale, y1: s.y * scale, x2: e.x * scale, y2: e.y * scale, ...(pose.depth?.[b.id] !== undefined && { z: pose.depth[b.id] * scale }) });
  }
  return out;
}

// The sole of a foot segment (ankle to ball): its heel, the point under the ankle, its ball.
export function soleOf({ foot }, seg) {
  const { ankle, ball } = foot;
  const dx = seg.x2 - seg.x1, dy = seg.y2 - seg.y1, q = ankle * ankle + ball * ball;
  const fx = (ball * dx - ankle * dy) / q, fy = (ball * dy + ankle * dx) / q; // one unit forward along the sole
  const back = (d) => ({ x: seg.x2 - d * fx, y: seg.y2 - d * fy });
  return { heel: back(ball + foot.heel), under: back(ball), ball: back(0) };
}

// What a body can stand on: its soles, and its fists. In a pose on two feet no fist is as low as a sole.
const FIST = 7;
export function lowestSupport(rig, segs) {
  return Math.min(lowestSole(rig, segs), ...segs.filter((s) => /^arm._l$/.test(s.id)).map((s) => s.y2 - FIST));
}

// The lowest point of the two soles.
export function lowestSole(rig, segs) {
  const feet = rig.bones.filter((b) => b.foot).map((b) => b.id);
  return Math.min(...segs.filter((s) => feet.includes(s.id)).flatMap((s) => {
    const { heel, ball } = soleOf(rig, s);
    return [heel.y, ball.y];
  }));
}
