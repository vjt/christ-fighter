import { getChar } from '../data/roster.js';
import { wayOut } from '../sim/fighter.js';
import { getMove } from '../sim/moves.js';
import { noise, soft } from './effects.js';
import { putTuft, tuft } from './props.js';
import { worldToScreen } from './view.js';

// What is seen of who goes down one chimney and up another (`gone`): soot closes on him, a hearth glows where he was, a line of soot runs on the floor to where he comes out, and embers go up there
// just before him, so that the other can read it. All of it is told by the tick of his move.
const FIRE = '#ff7a1a', PUFFS = 8, CLEARS = 18, EMBERS = 10, WARNS = 6, TAIL = 0.35; // ticks until a cloud is gone; ticks before he is up; a part of the way
const going = (state) => state.fighters.filter((f) => f.action === 'attack' && getMove(f).gone).map((f) => { const [from, to] = getMove(f).gone; return { f, from, to, t: f.actionTick }; });

export function drawHearths(ctx, view, state, calm = false) {
  for (const { f, from, to, t } of going(state)) {
    if (t >= to) continue;
    const k = view.scale, at = worldToScreen(view, f.x, 0), glow = Math.sin((Math.PI * t) / to) * (calm ? 1 : 0.85 + 0.15 * Math.sin(1.3 * t)), r = 95 * k;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = glow; ctx.drawImage(soft(FIRE), at.sx - r, at.sy - 0.4 * r, 2 * r, 0.7 * r); ctx.restore();
    if (t < from) continue;
    const way = wayOut(state, f).x - f.x, part = (t - from) / (to - from), l = worldToScreen(view, f.x + way * Math.max(0, part - TAIL), 0), head = worldToScreen(view, f.x + way * part, 0);
    ctx.save(); ctx.fillStyle = 'rgba(14, 10, 9, 0.75)'; ctx.beginPath(); ctx.ellipse((l.sx + head.sx) / 2, head.sy, Math.abs(head.sx - l.sx) / 2 + 10 * k, 5 * k, 0, 0, 2 * Math.PI); ctx.fill();
    for (let j = 0; j < 3; j++) putTuft(ctx, soot(), { sx: head.sx - Math.sign(way) * 14 * j * k, sy: head.sy - 8 * k }, (30 - 6 * j) * k, 0.4 * t + j);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = calm ? 0.8 : 0.7 + 0.2 * Math.sin(2.1 * t); const e = 34 * k; ctx.drawImage(soft(FIRE), head.sx - e, head.sy - 0.5 * e, 2 * e, 0.8 * e); // the fire goes with him: the floor is as dark as the soot
    ctx.restore();
  }
}
export function drawSoot(ctx, view, state, calm = false) {
  for (const { f, from, to, t } of going(state)) {
    const { w, h } = getChar(f.charId).stats, k = view.scale;
    if (t < Math.min(to, from + CLEARS)) cloud(ctx, view, f.x, w, h, Math.min(1, (t + 1) / from), Math.max(0, (t - from) / CLEARS));
    if (t >= to && t < to + CLEARS) cloud(ctx, view, f.x, w, h, 1, (t - to) / CLEARS);
    if (t < to - WARNS || t > to + WARNS) continue;
    const { sx, sy } = worldToScreen(view, t < to ? wayOut(state, f).x : f.x, 0), up = t - to + WARNS;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - up / (2 * WARNS + 1);
    if (calm) { const r = 40 * k; ctx.drawImage(soft(FIRE), sx - r, sy - r, 2 * r, 2 * r); ctx.restore(); continue; } // it still says where he comes up
    for (let j = 0; j < EMBERS; j++) { const r = (10 - 4 * noise(j)) * k, x = sx + (noise(2.7 * j) - 0.5) * w * k, y = sy - up * (7 + 14 * noise(4.1 * j)) * k; ctx.drawImage(soft(FIRE), x - r, y - r, 2 * r, 2 * r); }
    ctx.restore();
  }
}
const soot = () => tuft('soot', '58, 50, 47', '18, 14, 13');
// `closed`: how much of him it covers; `cleared`: how much of it is gone, up and away.
function cloud(ctx, view, x, w, h, closed, cleared) {
  const k = view.scale; ctx.save(); ctx.globalAlpha = closed * (1 - cleared);
  for (let j = 0; j < PUFFS; j++) {
    const at = worldToScreen(view, x + (((j * 0.618) % 1) - 0.45) * w * (2.2 - closed + cleared), // one here and one there, never two together
      h * (0.08 + (0.8 * j) / PUFFS) + 50 * cleared * noise(j));
    putTuft(ctx, soot(), at, (0.34 + 0.16 * noise(3.1 * j)) * h * (0.6 + 0.4 * closed + 0.4 * cleared) * k, j + 0.8 * cleared);
  }
  ctx.restore();
}
