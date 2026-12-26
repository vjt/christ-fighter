import { getChar, ROSTER } from '../data/roster.js';
import { rigOf } from '../data/rigs/index.js';
import { worldBox } from '../sim/boxes.js';
import { lay } from './rigs.js';
import { drawFigure } from './skin-dummy.js';

// To look at, with `#poses`: in no page of the game, and not in what the first page loads.
// The poses to look at for a fighter: all, but those that only the moves of somebody else use.
export function posesOnSheet(c) {
  const usedBy = (d) => Object.values(d.moves).flatMap((m) => [m.pose, m.via, m.lift, m.then, m.falls, m.sits, m.helper?.pose, m.helper?.via].flat()).concat(d.ducks ?? [], d.cowers ?? [], d.lies ?? [], d.wins ?? []), mine = new Set(usedBy(c)), theirs = new Set(Object.values(ROSTER).flatMap(usedBy));
  return Object.keys(rigOf(c).poses).filter((name) => mine.has(name) || !theirs.has(name));
}
export const SHEET = { cols: 14, cw: 68, ch: 132, t: 0.5 }; // fifty-six poses

// flags.poses: the key poses of a fighter (`poses=<id>`, Babbo without a name) in a grid, facing right, with the
// hitbox of the moves that use an attack pose outlined in debug.
export function drawPoseSheet(ctx, view, { only = null, debug = false, art = null } = {}) {
  const id = only || 'babbo', g = SHEET, k = view.scale;
  ctx.fillStyle = '#10142e'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const c = getChar(id), rig = rigOf(c), { poses } = rig, names = posesOnSheet(c);
  names.forEach((name, i) => {
    const cx = (i % g.cols) * g.cw + g.cw * 0.45;
    const floor = (Math.floor(i / g.cols) + 1) * g.ch - 10; // view units, y down
    const P = (lx, ly) => ({ sx: view.offX + (cx + lx) * k, sy: view.offY + (floor - ly) * k });
    const fl = P(-g.cw * 0.42, 0), fr = P(g.cw * 0.42, 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(fl.sx, fl.sy); ctx.lineTo(fr.sx, fr.sy); ctx.stroke();
    drawFigure(ctx, { P, k, facing: 1 }, lay(rig, poses[name], { floor: 0 }), c,
      { art, sc: (c.stats.h / 200) * g.t, move: Object.values(c.moves).find((m) => m.pose === name && m.prop) });
    ctx.fillStyle = '#f2e6c0'; ctx.font = `${9 * k}px system-ui, sans-serif`; ctx.textAlign = 'center';
    const lb = P(0, -9); ctx.fillText(`${id[0]}:${name}`, lb.sx, lb.sy);
    if (!debug) return;
    for (const m of Object.values(c.moves)) {
      if (m.pose !== name || !m.hitbox) continue;
      const h = worldBox({ x: 0, y: 0, facing: 1 }, m.hitbox), l = P(h.l * g.t, h.t * g.t), r = P(h.r * g.t, h.b * g.t);
      ctx.strokeStyle = '#ff3355'; ctx.strokeRect(l.sx, l.sy, r.sx - l.sx, r.sy - l.sy);
    }
  });
}
