import { dice } from './dice.js';
import { worldToScreen } from './view.js';

// Blood as a crib theatre has it, a little and painted: dark drops fly off a blow, fall, and dry on the floor. Nothing stays on a body. A thin
// light edge, or they are lost on a red coat.
const PAINT = '#64060b', EDGE = '#dd7a66';
const FALL = 0.62; // units a tick, every tick
const DRY = 210; // ticks a stain lasts; it fades in the last two thirds
const CAP = 60; // drops and stains together, the oldest go first
const SHAPES = 3;

// A stain seen as flat as the floor is: one large spot and two small ones. Painted once.
let stains = null;
function shapes() {
  return (stains ??= Array.from({ length: SHAPES }, (_, i) => {
    const cv = document.createElement('canvas'), r = dice(7 + i); cv.width = 96; cv.height = 36;
    const g = cv.getContext('2d'), spots = [[44, 18, 30, 10], [78, 12 + 12 * r(), 5 + 5 * r(), 3], [10 + 8 * r(), 10 + 14 * r(), 4 + 4 * r(), 2.5]];
    for (const [color, more] of [[EDGE, 1.6], [PAINT, 0]]) {
      g.fillStyle = color; g.globalAlpha = more ? 0.55 : 1;
      for (const [x, y, w, h] of spots) { g.beginPath(); g.ellipse(x, y, w + more, h + more, 0, 0, Math.PI * 2); g.fill(); }
    }
    return cv;
  }));
}

// `calm`: whether the player asked for less motion. Then nothing flies: only the stains are seen. `longDrops`: drops for bodies that are not painted (the
// 3D trial): each is as long as the way it goes in a tick and a half, and as much thinner, one in three is a round speck, and the edge is half as strong.
export function createBlood({ calm = () => false, longDrops = false } = {}) {
  let drops = [];
  const age = (d, tick) => tick - d.born;

  return {
    clear() { drops = []; },
    // `count` drops from a point, thrown to the side `dir`, as strong as `force`: the hitstop of a move. `wait`: ticks from now.
    spray(tick, { x, y, dir }, { count, force, wait = 0 }) {
      const r = dice(tick * 97 + Math.round(x)), k = force / 10;
      for (let i = 0; i < count; i++) {
        const vx = dir * (0.8 + 5 * r()) * k, vy = (8 * r() - 0.5) * k, lane = 14 * r(); // how much nearer to us than their feet it falls
        const lands = (vy + Math.sqrt(vy * vy + 2 * FALL * (y + lane))) / FALL;
        drops.push({ born: tick + wait, x, y, vx, vy, lane, lands, size: 1.4 + 2.8 * r() * r(), shape: Math.floor(SHAPES * r()), speck: longDrops && i % 3 === 0 }); // most are small
      }
      drops = drops.slice(-CAP);
    },
    tidy(tick) { drops = drops.filter((d) => age(d, tick) < d.lands + DRY); },
    drawFloor(ctx, view, tick) {
      const lying = drops.filter((d) => age(d, tick) >= d.lands);
      if (!lying.length) return;
      ctx.save();
      for (const d of lying) {
        const t = age(d, tick) - d.lands, { sx, sy } = worldToScreen(view, d.x + d.vx * d.lands, -d.lane);
        const w = d.size * (2 + 1.6 * Math.min(1, t / 5)) * view.scale;
        ctx.globalAlpha = Math.min(1, 1.5 * (1 - t / DRY));
        ctx.drawImage(shapes()[d.shape], sx - w, sy - w * 0.375, 2 * w, w * 0.75);
      }
      ctx.restore();
    },
    // All in one path: a drop is a tear, its tail where it comes from; a speck is round.
    drawAir(ctx, view, tick) {
      const flying = calm() ? [] : drops.filter((d) => age(d, tick) >= 0 && age(d, tick) < d.lands);
      if (!flying.length) return;
      ctx.save(); ctx.beginPath();
      for (const d of flying) {
        const t = age(d, tick), vy = d.vy - FALL * t, { sx, sy } = worldToScreen(view, d.x + d.vx * t, d.y + d.vy * t - (FALL * t * t) / 2);
        const way = Math.atan2(-vy, d.vx), speed = Math.hypot(d.vx, vy);
        if (d.speck) { const r = 0.7 * d.size * view.scale; ctx.moveTo(sx + r, sy); ctx.arc(sx, sy, r, 0, Math.PI * 2); continue; }
        const size = longDrops ? d.size * Math.sqrt((2 * d.size) / (2 * d.size + 1.5 * speed)) : d.size; // as much blood, only longer
        const r = size * view.scale, tail = longDrops ? r + 1.5 * speed * view.scale : r * (1.4 + 0.3 * speed);
        ctx.moveTo(sx - tail * Math.cos(way), sy - tail * Math.sin(way));
        ctx.arc(sx, sy, r, way - 1.9, way + 1.9); ctx.closePath();
      }
      ctx.lineJoin = 'round'; ctx.lineWidth = 1.6 * view.scale; ctx.strokeStyle = EDGE;
      if (longDrops) { ctx.globalAlpha = 0.5; ctx.stroke(); ctx.globalAlpha = 1; } else ctx.stroke();
      ctx.fillStyle = PAINT; ctx.fill();
      ctx.restore();
    },
    get count() { return drops.length; },
  };
}
