import { createCut } from './cut.js';
import { ATLAS } from '../data/atlas/index.js';

// What hangs from a body and lags behind it: the tail of the hat, the beard, the hair
// ("secondary motion"). Each is a pendulum on a spring: the spring pulls it to where it hangs in the
// picture, the hinge drags it along, and it goes past and comes back.
const rad = Math.PI / 180;

// Where a loose piece hangs from the segment of its bone, in the units of the segment, and the angle at
// which it would rest. `follow`: how much it turns with the bone instead of hanging straight down. The rest
// of its data: `limit` degrees each way, `period` of a swing in ticks, `damping` (1: no swing back), `jolt`:
// how much of the hinge's jolts it takes, `r`: half its thickness at the end, in rig units.
export function hinge(piece, seg, scale) {
  const dx = seg.x2 - seg.x1, dy = seg.y2 - seg.y1, n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
  const [along, across] = piece.at;
  const lean = ((Math.atan2(dy, dx) / rad - piece.upright + 540) % 360) - 180;
  return {
    x: seg.x1 + (along * ux + across * uy) * scale, y: seg.y1 + (along * uy - across * ux) * scale,
    angle: piece.rest + piece.follow * lean,
  };
}

// The nearest angle to `a` that keeps the end of a piece out of the floor; the hinge is `up` over it.
export function overFloor(a, up, len, r) {
  const s = (r - up) / len;
  if (s <= -1 || s >= 1) return a; // too short to reach the floor, or a hinge that is in it
  const right = Math.asin(s) / rad, left = -180 - right; // between them, the end is too low
  const turns = 360 * Math.floor((a + 270) / 360), b = a - turns; // -270..90, straight down in the middle
  if (b <= left || b >= right) return a;
  return (b - left < right - b ? left : right) + turns;
}

// The angle each loose piece of a fighter is away from its rest, in degrees. Reads the state, never
// writes it, and counts in match ticks.
export function createLoose({ calm = () => false } = {}) {
  const cut = createCut();
  let mem = [];
  return {
    // `segs`: the bones of the fighter, from solve(), at the size `scale`
    swing(state, f, segs, scale) {
      if (cut(state)) mem = [{}, {}];
      const mine = mem[f.idx], out = {};
      for (const [id, piece] of Object.entries(ATLAS[f.charId]?.loose || {})) {
        const h = hinge(piece, segs.find((s) => s.id === piece.on), scale);
        const at = { x: f.facing * f.x + h.x, y: f.y + h.y }; // x grows forward, as in the bones
        const m = mine[id], ticks = m ? state.tick - m.tick : 0;
        if (!m || m.facing !== f.facing || ticks < 0) {
          mine[id] = { at, vx: 0, vy: 0, off: 0, turn: 0, rest: h.angle, facing: f.facing, tick: state.tick };
        } else if (ticks > 0) {
          const vx = (at.x - m.at.x) / ticks, vy = (at.y - m.at.y) / ticks, turned = h.angle - m.rest;
          const pull = (2 * Math.PI / piece.period) ** 2, drag = 2 * piece.damping * (2 * Math.PI / piece.period);
          const len = (piece.len / ATLAS[f.charId].unit) * scale;
          m.off -= turned; // the rest moves, the piece is still where it was
          for (let i = 0; i < ticks; i++) {
            // the jolt of the hinge comes on the first tick, along the way the piece can swing
            const a = (h.angle + m.off) * rad;
            const jolt = i ? 0 : ((vx - m.vx) * -Math.sin(a) + (vy - m.vy) * Math.cos(a)) * (piece.jolt / len / rad);
            m.turn += -pull * m.off - drag * m.turn - jolt;
            m.off += m.turn;
            if (Math.abs(m.off) > piece.limit) { m.off = Math.sign(m.off) * piece.limit; m.turn = 0; }
            const now = h.angle + m.off, free = overFloor(now, at.y, len, piece.r * scale);
            if (free !== now) { m.off = free - h.angle; m.turn = 0; }
          }
          Object.assign(m, { at, vx, vy, rest: h.angle, tick: state.tick });
        }
        out[id] = calm() ? 0 : mine[id].off;
      }
      return out;
    },
  };
}
