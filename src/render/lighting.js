import { STAGE } from '../sim/constants.js';

// The shadows on the floor. The light on the bodies is in figures/cutout.js.
const LEAN = 0.5 / 244, FLAT = 0.24; // how a shadow falls for each unit of height: sideways per unit from
                                     // under the lantern, and down on the screen
const TALL = 290;                    // where it is thinnest
const TAU = Math.PI * 2, RIGHT = Math.PI / 2;

// The painted things know one lantern: the nearest.
export const nearest = (lamps, x) => lamps.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));

// A body is a round bar for every bone. `f`: whose bones they are, `girth`: bone id -> half width.
export function traceBody(ctx, f, segs, girth) {
  for (const s of segs) {
    const x1 = f.x + f.facing * s.x1, y1 = f.y + s.y1, x2 = f.x + f.facing * s.x2, y2 = f.y + s.y2;
    const a = Math.atan2(y2 - y1, x2 - x1), r = girth[s.id];
    ctx.moveTo(x2 + r * Math.sin(a), y2 - r * Math.cos(a));
    ctx.arc(x2, y2, r, a - RIGHT, a + RIGHT);
    ctx.arc(x1, y1, r, a + RIGHT, a + 3 * RIGHT);
    ctx.closePath();
  }
}

// What stands at `x` lies on the floor as a shadow, away from the lantern. `trace(ctx)` adds its outline to
// the path, in world units, y up. It is one path, so that parts that overlap are not darker. `under`: a part of it is under the floor, and has no shadow.
export function castShadow(ctx, scene, lamp, x, trace, under = false) {
  const k = scene.scale, g = ctx.createLinearGradient(0, 0, 0, TALL);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.42)'); g.addColorStop(1, 'rgba(0, 0, 0, 0.1)');
  ctx.save();
  ctx.transform(k, 0, k * LEAN * (x - lamp.x), k * FLAT, scene.offX, scene.offY + STAGE.FLOOR_Y * k);
  if (under) { ctx.beginPath(); ctx.rect(-1e4, 0, 2e4, 1e4); ctx.clip(); }
  ctx.beginPath(); trace(ctx);
  ctx.fillStyle = g; ctx.fill('nonzero');
  ctx.restore();
}

// The small dark spot under what stands or lies between `l` and `r`, `up` units over the floor.
export function drawSpot(ctx, scene, { l, r, up }) {
  const near = 1 / (1 + up / 120), k = scene.scale;
  ctx.fillStyle = `rgba(0, 0, 0, ${0.45 * near})`;
  ctx.beginPath(); ctx.ellipse(scene.offX + ((l + r) / 2) * k, scene.offY + (STAGE.FLOOR_Y + 2) * k, ((r - l) / 2 + 12) * near * k, 8 * near * k, 0, 0, TAU); ctx.fill();
}
