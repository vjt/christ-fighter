import { getChar } from '../../data/roster.js';
import { getMove } from '../../sim/moves.js';
import { canvas, drawWave, edge, GRIP, LOOK, paintWave, picture, putTuft, shades, STEEL, TOOLS, tuft } from '../props.js';
import { HELD } from '../tools.js';
import { rounded, worldToScreen } from '../view.js';

// Germano: the umbrella, shut and open; the balloon that he shouts, without a letter in it; the desk he brings his fist down on; the tie, which is a whip; and what is seen of his anger.

// --- The umbrella ---------------------------------------------------------------------------------------------------------------------------
const CLOTH = [[0, '#7f95dc'], [0.35, '#4659a8'], [1, '#1f2a5c']], CANE = [[0, '#e0a860'], [0.5, '#a86a2c'], [1, '#5c3412']], SPOKES = 4;
function shaft(g, to) { // the crook behind the hand, the stick, the point
  g.lineCap = 'round'; for (const [w, c] of [[5.4, '#1c120a'], [3.8, '#b8752f'], [1.2, '#f0c080']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(5, 0); g.lineTo(-7, 0); g.arc(-7, 5.5, 5.5, -Math.PI / 2, -1.4 * Math.PI, true); g.stroke(); }
  g.fillStyle = shades(g, 0, -1.6, 0, 1.6, STEEL); g.fillRect(4, -1.5, to - 4, 3); g.beginPath(); g.moveTo(to - 7, -1.9); g.lineTo(to, 0); g.lineTo(to - 7, 1.9); g.closePath(); g.fill(); edge(g);
}
Object.assign(TOOLS, {
  umbrella: { box: [-15, -9, 71, 22.5], paint(g) {
    shaft(g, 56); const furled = () => { g.beginPath(); g.moveTo(6, -4); g.quadraticCurveTo(12, -9, 21, -7.4); g.quadraticCurveTo(36, -6, 49, -2.2); g.lineTo(49, 2.2); g.quadraticCurveTo(36, 6, 21, 7.4); g.quadraticCurveTo(12, 9, 6, 4); g.closePath(); };
    furled(); g.fillStyle = shades(g, 0, -6, 0, 6, CLOTH); g.fill(); edge(g);
    g.save(); furled(); g.clip(); g.strokeStyle = 'rgba(10, 14, 40, 0.7)'; g.lineWidth = 0.9; for (const x of [14, 24, 34, 43]) { g.beginPath(); g.moveTo(x - 5, -7); g.quadraticCurveTo(x + 3, 0, x + 1, 7); g.stroke(); } // the folds go round it
    g.fillStyle = '#e8c45a'; g.fillRect(16, -8, 2.6, 16); g.restore(); // the strap
  } },
  opened: { box: [-15, -54, 72, 108], paint(g) { // seen from its side, the point at who has it in his face
    shaft(g, 56); g.strokeStyle = '#8d97a3'; g.lineWidth = 1; for (const y of [-30, 30]) { g.beginPath(); g.moveTo(14, 0); g.lineTo(26, y); g.stroke(); }
    const rim = (i) => 52 * Math.sin(((i / SPOKES) - 0.5) * Math.PI), dome = (y) => { g.quadraticCurveTo(50, y * 0.62, 50, 0); };
    for (let i = 0; i < SPOKES; i++) { // one panel after the other, the hem of each hollow
      const [a, b] = [rim(i), rim(i + 1)]; g.beginPath(); g.moveTo(17, a); dome(a); g.quadraticCurveTo(50, b * 0.62, 17, b); g.quadraticCurveTo(25, (a + b) / 2, 17, a); g.closePath();
      g.fillStyle = i % 2 ? shades(g, 0, a, 0, b, [[0, '#f4ead0'], [1, '#c9b88e']]) : shades(g, 17, 0, 50, 0, [[0, '#28356e'], [1, '#6d84d2']]); g.fill(); edge(g);
    }
  } },
});
HELD.push('umbrella', 'opened');
Object.assign(GRIP, { brolly: 2, poke: 16 });

// --- The balloon: what he says, in signs --------------------------------------------------------------------------------------------------------
const INK = '#2a1206', RED = '#d3261a';
const line = (g, ...at) => { g.beginPath(); g.moveTo(at[0], at[1]); for (let i = 2; i < at.length; i += 2) g.lineTo(at[i], at[i + 1]); g.stroke(); }, dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fill(); };
const SIGNS = [ // each about 10 units from its middle to its side
  (g) => { g.beginPath(); for (let a = 0; a < 15; a += 0.4) g.lineTo(0.62 * a * Math.cos(a), 0.62 * a * Math.sin(a)); g.stroke(); }, // a head that spins
  (g) => { g.fillStyle = RED; g.beginPath(); for (const [x, y] of [[3, -11], [-7, 2], [-1, 2], [-4, 11], [8, -3], [2, -3], [7, -11]]) g.lineTo(x, y); g.closePath(); g.fill(); g.lineWidth *= 0.5; g.stroke(); }, // lightning
  (g) => { // a skull
    dot(g, 0, -2.5, 8.5); g.fillRect(-5, 3, 10, 7); g.fillStyle = '#fffdf2'; dot(g, -3.4, -2.4, 2.4); dot(g, 3.4, -2.4, 2.4); for (const x of [-2.7, 0, 2.7]) g.fillRect(x - 0.5, 6, 1, 4);
  },
  (g) => { g.fillStyle = RED; g.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 4.4 : 10.5; g.lineTo(r * Math.cos((i * Math.PI) / 8), r * Math.sin((i * Math.PI) / 8)); } g.closePath(); g.fill(); g.lineWidth *= 0.5; g.stroke(); }, // a bang
  (g) => { dot(g, -1.5, 2.5, 7.6); g.fillStyle = '#fffdf2'; dot(g, -4, 0, 1.8); line(g, 3, -4, 6, -8, 9, -7.5); g.fillStyle = RED; dot(g, 9.6, -8.2, 2.7); }, // a bomb
  (g) => { // a black cloud, and what falls out of it
    for (const [x, y, r] of [[-6, -1, 4.6], [-1, -5, 5.6], [5.4, -2, 4.8]]) dot(g, x, y, r); g.fillRect(-7, -3, 13, 6.4); g.strokeStyle = RED; for (const x of [-5, 0.6, 6.2]) line(g, x, 6, x - 2.6, 10.6);
  },
];
// By how big it is: the box it is thrown with, then the signs, [which, x, y, size], from its middle, in units of that box.
const SAID = {
  small: { w: 56, h: 40, spikes: 13, signs: [[0, -16, 1, 0.8], [1, 1, 0, 1], [2, 17, 0, 0.8]] },
  big: { w: 90, h: 70, spikes: 17, signs: [[2, -25, -10, 1.15], [1, -2, -12, 1.3], [0, 23, -8, 1], [3, -14, 16, 1], [4, 13, 16, 1.05]] },
  whole: { w: 150, h: 130, spikes: 23, signs: [[1, -44, -24, 1.7], [2, -6, -32, 1.8], [3, 32, -30, 1.5], [0, -46, 14, 1.4], [5, -7, 12, 1.6], [4, 38, 6, 1.7], [3, -25, 41, 1], [1, 6, 44, 1.1], [0, 34, 36, 0.9]] },
};
const EDGE = 1.3, BUBBLE = 2; // how much larger than its box its picture is; pixels a unit
// Two pictures of each, not quite the same: it boils.
const balloon = (size, color, n) => picture(`balloon ${size} ${color} ${n}`, () => {
  const { w, h, spikes, signs } = SAID[size], W = w * EDGE, H = h * EDGE; return canvas(W * BUBBLE, H * BUBBLE, (g) => {
    g.scale(BUBBLE, BUBBLE); g.translate(W / 2, H / 2); g.lineJoin = g.lineCap = 'round'; g.beginPath();
    for (let i = 0; i < 2 * spikes; i++) { // the edge of a shout; behind, where it comes from, it is drawn out to his mouth
      const a = (i * Math.PI) / spikes, out = i % 2 ? 0.8 : 1.02 + 0.13 * Math.sin(5 * i + 2 * n), tail = i === spikes || i === spikes + 1 ? 1.24 : 1; g.lineTo((w / 2) * out * tail * Math.cos(a), (h / 2) * out * Math.sin(a));
    }
    g.closePath(); g.lineWidth = 7; g.strokeStyle = '#1c120a'; g.stroke(); g.lineWidth = 3.6; g.strokeStyle = color; g.stroke();
    const f = g.createRadialGradient(0, 0, 0, 0, 0, w / 2); f.addColorStop(0, '#fffdf2'); f.addColorStop(0.7, '#fff3cf'); f.addColorStop(1, '#ffc58a'); g.fillStyle = f; g.fill();
    for (const [i, x, y, k] of signs) { g.save(); g.translate(x, y); g.rotate((n ? -1 : 1) * 0.12 * (i % 2 ? 1 : -1)); g.scale(k, k); g.strokeStyle = g.fillStyle = INK; g.lineWidth = 2.4; SIGNS[i](g); g.restore(); }
  });
});
const BOIL = 4, BIRTH = 3; // ticks a picture is seen for; ticks in which it gets its size
function drawShout(ctx, view, p, color, size) {
  const age = getChar('germano').moves[p.move].projectile.life - p.life, img = balloon(size, color, Math.floor(p.life / BOIL) % 2), k = view.scale * Math.min(1, 0.8 + (0.2 * age) / BIRTH) * (1 + 0.03 * Math.sin(p.life * 0.9)), at = worldToScreen(view, p.x, p.y + p.h / 2), dir = Math.sign(p.vx);
  const { w, h } = SAID[size], W = w * EDGE, H = h * EDGE; ctx.save(); ctx.translate(at.sx, at.sy); ctx.rotate(0.05 * Math.sin(p.life * 0.6)); ctx.scale(dir * k, k);
  ctx.strokeStyle = 'rgba(255, 243, 207, 0.6)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); for (const y of [-0.28, 0.02, 0.3]) { ctx.moveTo(-W * 0.56, y * h); ctx.lineTo(-W * (0.72 + 0.1 * Math.sin(p.life + 9 * y)), y * h * 1.1); } ctx.stroke(); // the way it has come
  ctx.drawImage(img, -W / 2, -H / 2, W, H); ctx.restore();
}

// It bursts on who it strikes, and all that was said in it flies about.
const sign = (i) => picture(`sign ${i}`, () => canvas(90, 90, (g) => { g.scale(3, 3); g.translate(15, 15); g.lineJoin = g.lineCap = 'round'; g.shadowColor = '#fffdf2'; g.shadowBlur = 6; g.strokeStyle = g.fillStyle = INK; g.lineWidth = 2.6; for (let n = 0; n < 5; n++) { g.save(); SIGNS[i](g); g.restore(); } }));
const putSign = (ctx, view, i, x, y, size, turn) => { const at = worldToScreen(view, x, y), r = 15 * size * view.scale; ctx.save(); ctx.translate(at.sx, at.sy); ctx.rotate(turn); ctx.drawImage(sign(i), -r, -r, 2 * r, 2 * r); ctx.restore(); };
const spread = (i) => (i * 0.618) % 1; // 0 to 1, each far from the last
const BURST = { small: { signs: 4, far: 3.4, size: 0.9 }, big: { signs: 7, far: 4.4, size: 1.15 }, whole: { signs: 14, far: 7, size: 1.7 } }, FALL = 0.3, SLOW = 0.45; // how many, units a tick, how large; what pulls them down; how slowly they go while the game stands still
function drawBurst(ctx, view, { x, y, dir, size, stop, lasts }, age) {
  const { signs, far, size: big } = BURST[size], t = SLOW * Math.min(age, stop) + Math.max(0, age - stop); ctx.save(); ctx.globalAlpha = Math.min(1, (lasts - age) / 10);
  for (let i = 0; i < signs; i++) { const a = 2.4 * i, v = far * (0.25 + 0.75 * spread(i + 3)); putSign(ctx, view, i % SIGNS.length, x + (v * Math.cos(a) + 0.8 * dir) * t, Math.max(8, y + (v * Math.sin(a) + 2.2) * t - (FALL * t * t) / 2), big * (0.8 + 0.4 * spread(i)), (spread(i + 7) - 0.5) * 0.25 * t); }
  ctx.restore();
}
// After the balloon that has it all, he goes on: one more sign at a time, out of his mouth.
const MORE = { every: 7, from: 4, to: 40, lasts: 22 };
function drawMore(ctx, view, { f, bones, size }, m) {
  const t = f.actionTick - m.startup, head = bones.find((b) => b.id === 'head'), k = size; ctx.save();
  for (let born = MORE.from; born <= Math.min(t, MORE.to); born += MORE.every) { const a = t - born, i = born % SIGNS.length; if (a >= MORE.lasts) continue; ctx.globalAlpha = Math.min(1, (MORE.lasts - a) / 8); putSign(ctx, view, i, f.x + f.facing * (head.x2 + (24 + 3.2 * a) * k), f.y + head.y2 + (1.6 * a - 6) * k + 5 * Math.sin(born), 0.6 + 0.06 * Math.min(a, 10), 0.3 * Math.sin(born + a * 0.3)); }
  ctx.restore();
}

// --- The fist on the desk: as high as his belt. What he breaks of it goes down to the floor, where the wave begins -------------------------------------------
const DESK = { w: 86, h: 102, x: 82, comes: 6, breaks: 10, lasts: 46, fades: 12 }; // units, its middle ahead of him; ticks: it is there after so many, it gives way for so many, how long one sees what is left of it, and how it goes
const drawer = (g, x, y) => { g.fillStyle = shades(g, 0, y, 0, y + 17, [[0, '#dba362'], [1, '#93602f']]); g.fillRect(x, y, 24, 17); g.strokeStyle = '#3a200a'; g.lineWidth = 1.2; g.strokeRect(x, y, 24, 17); g.fillStyle = '#ffe08a'; g.fillRect(x + 8.5, y + 7, 7, 2.8); };
const desk = (half) => picture(`desk ${half}`, () => canvas(DESK.w * 3, DESK.h * 3, (g) => { // its left half, its right half, or both
  g.scale(3, 3); if (half) { g.beginPath(); const s = half === 'left' ? 1 : -1, x = half === 'left' ? 0 : DESK.w; g.moveTo(x, 0); for (const [u, y] of [[46, 0], [39, 5], [48, 10], [40, 17], [45, 28], [40, 110]]) g.lineTo(x + s * (s > 0 ? u : DESK.w - u), y); g.lineTo(x, 110); g.closePath(); g.clip(); }
  const wood = [[0, '#c98f4e'], [1, '#7a4a20']]; g.fillStyle = shades(g, 0, 8, 0, DESK.h, wood); g.fillRect(6, 9, 30, 86); edge(g); for (const x of [7, 31]) g.fillRect(x, 94, 4, 8); g.fillRect(75, 9, 5.5, 93); g.fillRect(36, 9, 40, 8);
  for (const y of [13, 33, 53, 73]) { if (half && y === 13) { g.fillStyle = '#2a1606'; g.fillRect(9, y, 24, 17); } else drawer(g, 9, y); } // the first one is out of it
  g.fillStyle = shades(g, 0, 1, 0, 10, [[0, '#f0bf7c'], [1, '#8f5a28']]); rounded(g, 0.8, 2, DESK.w - 1.6, 8, 1.5); g.fill(); edge(g);
}));
const pulled = () => picture('pulled', () => canvas(78, 57, (g) => { g.scale(3, 3); drawer(g, 1, 1); })), chip = () => picture('chip', () => canvas(48, 24, (g) => { g.scale(3, 3); g.fillStyle = '#c98f4e'; g.beginPath(); g.moveTo(0, 3); g.lineTo(9, 0.5); g.lineTo(16, 4.5); g.lineTo(7, 5); g.lineTo(5, 7.5); g.closePath(); g.fill(); edge(g); }));
const SHEETS = 4, page = () => picture('page', () => canvas(60, 72, (g) => { // one of the pages that he was to read
  g.scale(3, 3); g.fillStyle = '#fffaf0'; g.fillRect(1, 1, 18, 22); g.strokeStyle = '#1c120a'; g.lineWidth = 1; g.strokeRect(1, 1, 18, 22); g.strokeStyle = '#8a8478'; g.lineWidth = 1.1; for (const y of [5, 8.5, 12, 15.5, 19]) line(g, 4, y, y === 19 ? 10 : 16, y);
}));
function drawDesk(ctx, view, { f }, m) { // it is put down before him
  const t = f.actionTick, k = view.scale; if (t < 2 || t >= m.startup) return;
  const at = worldToScreen(view, f.x + f.facing * DESK.x, 0), u = Math.min(1, (t - 1) / DESK.comes);
  ctx.save(); ctx.translate(at.sx, at.sy); ctx.scale(f.facing * k, k * (u * (2 - u) + 0.12 * Math.sin(Math.PI * u))); ctx.drawImage(desk(''), -DESK.w / 2, -DESK.h, DESK.w, DESK.h); ctx.restore();
}
// How a thing goes that is thrown `up` units a tick from the height `y`, and what pulls it down: how high it is, never under the floor.
const thrown = (y, up, pull, t) => Math.max(0, y + up * t - (pull * t * t) / 2);
const BITS = [[-26, 1.2, 5.2, 0.5], [-8, -1.6, 6.4, -0.7], [10, 2.3, 5.8, 0.9], [22, 3.4, 4.2, -0.4], [2, 0.5, 7.2, 0.6]]; // splinters: from where, how fast ahead and up, how fast they turn
function drawBroken(ctx, view, { x, dir }, t) {
  const k = view.scale, at = worldToScreen(view, x, 0), u = Math.min(1, (t + 1) / DESK.breaks), sag = 0.5 * u * (2 - u), fade = Math.min(1, (DESK.lasts - t) / DESK.fades);
  const put = (img, px, y, w, h, turn, squeeze = 1) => { const p = worldToScreen(view, x + dir * px, y); ctx.save(); ctx.translate(p.sx, p.sy); ctx.rotate(dir * turn); ctx.scale(dir * k * squeeze, k); ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore(); };
  ctx.save(); ctx.globalAlpha = fade; ctx.save(); ctx.translate(at.sx, at.sy); ctx.scale(dir * k, k);
  for (const s of [-1, 1]) { ctx.save(); ctx.translate(s * (DESK.w / 2 + 0.55 * DESK.h * Math.sin(sag)), 0); ctx.rotate(-s * sag); ctx.translate((-s * DESK.w) / 2, 0); ctx.drawImage(desk(s < 0 ? 'left' : 'right'), -DESK.w / 2, -DESK.h, DESK.w, DESK.h); ctx.restore(); } // it gives way in the middle
  ctx.restore();
  const down = thrown(80, 2.4, 0.62, t); put(pulled(), 6 + 2.2 * Math.min(t, 21), down + 9, 26, 19, 0.16 * (Math.min(t, 21) - 21)); // the first drawer
  for (const [from, ahead, up, turns] of BITS) { const last = (up + Math.sqrt(up * up + 2 * 0.6 * 96)) / 0.6, a = Math.min(t, last); put(chip(), from + ahead * a, thrown(96, up, 0.6, a) + 3, 16, 8, turns * a); }
  for (let i = 0; i < SHEETS; i++) { // the pages are blown up by the blow, and come down as paper does
    const y = Math.max(3, 98 + [52, 36, 70, 46][i] * Math.sin(Math.min(1, t / 10) * (Math.PI / 2)) - 0.09 * t * t); put(page(), [-34, 14, -8, 38][i] * (0.5 + 0.04 * t) + 7 * Math.sin(0.3 * t + 2 * i), y, 20, 24, 0.9 * Math.sin(0.24 * t + 1.7 * i), 0.45 + 0.55 * Math.abs(Math.cos(0.21 * t + i)));
  }
  ctx.restore();
}

// --- The tie -------------------------------------------------------------------------------------------------------------------------------------
const TIE = { long: 68, parts: 12, back: -190, straight: 25, over: 78, falls: 14, late: 2.4 }; // units; degrees: where it comes from, at the blow, and how far it goes on; ticks; how late its end is on its beginning
const turned = (t, { startup, active }) => (t < startup ? TIE.back + (TIE.straight - TIE.back) * Math.max(0, t / startup) ** 2 : t < startup + active ? TIE.straight : TIE.straight + (TIE.over - TIE.straight) * Math.sin(Math.min(1, (t - startup - active) / TIE.falls) * Math.PI) - 130 * Math.min(1, (t - startup - active) / TIE.falls) ** 2);
// Its points, from the hand, ahead and up.
export function tieOf(t, move) {
  const out = [{ x: 0, y: 0 }], still = t >= move.startup && t < move.startup + move.active;
  for (let i = 1; i <= TIE.parts; i++) { const u = i / TIE.parts, a = ((turned(still ? t : t - TIE.late * u * u, move) + (still ? 9 * Math.sin(u * 5) : 0)) * Math.PI) / 180, p = out[i - 1]; out.push({ x: p.x + (TIE.long / TIE.parts) * Math.cos(a), y: p.y + (TIE.long / TIE.parts) * Math.sin(a) }); }
  return out;
}
function ribbon(ctx, pts, k, more) { // wider to its end, which is a point
  const n = pts.length - 1, wide = (i) => (i === n ? 0 : 1.6 + 7.6 * (i / (n - 1)) ** 1.6) + more, sides = [[], []];
  for (let i = 0; i <= n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = (-(b.y - a.y) / d) * wide(i), ny = ((b.x - a.x) / d) * wide(i); sides[0].push([pts[i].x + nx, pts[i].y + ny]); sides[1].unshift([pts[i].x - nx, pts[i].y - ny]); }
  ctx.beginPath(); for (const [x, y] of sides.flat()) ctx.lineTo(x * k, -y * k); ctx.closePath();
}
// The tie is in his hand now, and not round his neck: who paints his body asks here.
export const tieInHand = (f) => { const m = f.action === 'attack' && f.moveId === 'cravattata' ? getMove(f) : null; return !!m && f.actionTick < m.startup + m.active + TIE.falls; };
function drawTie(ctx, view, { f, body, bones }, m) {
  const hand = bones.find((b) => b.id === 'armF_l'), t = f.actionTick, since = t - m.startup, pts = tieOf(t, m), k = view.scale, at = worldToScreen(view, f.x + body.facing * hand.x2, f.y + hand.y2);
  if (!tieInHand(f)) return; const [cloth, stripes] = getChar('germano').skin.tie;
  ctx.save(); ctx.translate(at.sx, at.sy); ctx.scale(f.facing, 1); ctx.lineJoin = 'round';
  ribbon(ctx, pts, k, 1.5); ctx.fillStyle = '#1c120a'; ctx.fill(); ribbon(ctx, pts, k, 0); ctx.fillStyle = cloth; ctx.fill();
  ctx.save(); ctx.clip(); ctx.strokeStyle = stripes; ctx.lineWidth = 1.7 * k; for (let i = 3; i < TIE.parts; i += 2) { const p = pts[i], q = pts[i + 1]; ctx.beginPath(); ctx.moveTo((p.x - 8) * k, -(p.y + 8) * k); ctx.lineTo((q.x + 4) * k, -(q.y - 10) * k); ctx.stroke(); } ctx.restore(); // its stripes
  if (since >= 0 && since < 5) { // the crack
    const tip = pts.at(-1), r = (12 + 3 * since) * k; ctx.globalAlpha = 1 - since / 6; ctx.translate(tip.x * k, -tip.y * k); ctx.fillStyle = '#fff6c8'; ctx.strokeStyle = '#1c120a'; ctx.lineWidth = 1.6 * k;
    ctx.beginPath(); for (let i = 0; i < 16; i++) { const d = i % 2 ? 0.38 * r : r; ctx.lineTo(d * Math.cos((i * Math.PI) / 8 + 0.2), d * Math.sin((i * Math.PI) / 8 + 0.2)); } ctx.closePath(); ctx.stroke(); ctx.fill();
  }
  ctx.restore();
}

// --- His anger: his face is as red as he is near to it, and when he is there it comes out of his ears -----------------------------------------------
const GLOW = 128, blush = () => picture('blush', () => canvas(GLOW, GLOW, (g) => { const f = g.createRadialGradient(GLOW / 2, GLOW / 2, 0, GLOW / 2, GLOW / 2, GLOW / 2); f.addColorStop(0, 'rgba(226, 30, 12, 1)'); f.addColorStop(0.62, 'rgba(226, 30, 12, 0.9)'); f.addColorStop(1, 'rgba(226, 30, 12, 0)'); g.fillStyle = f; g.fillRect(0, 0, GLOW, GLOW); }));
const steam = () => tuft('steam', '226, 231, 240', '158, 170, 194');
const REDDENS = 0.3, ANGRY = 0.6, FACE = 24, PUFFS = 3, WHISTLE = 26; // how red just before, and then; units: half his face; puffs from each ear, ticks each is seen for
function drawAnger(ctx, view, state, { f, body, char, bones, size }, calm) {
  const { rage, on } = f.carisma, { full } = char.carisma.params, much = on > 0 ? ANGRY : (REDDENS * rage) / full; if (!much) return;
  const head = bones.find((b) => b.id === 'head'), k = view.scale * size, way = body.facing, mid = { x: 0.08 * head.x1 + 0.92 * head.x2, y: 0.08 * head.y1 + 0.92 * head.y2 }, at = worldToScreen(view, f.x + way * mid.x, f.y + mid.y), r = FACE * k;
  ctx.save(); ctx.globalAlpha = much; ctx.drawImage(blush(), at.sx - r, at.sy - r, 2 * r, 2 * r);
  if (on > 0) for (const side of [-1, 1]) for (let i = 0; i < PUFFS; i++) {
    const u = (((calm ? 0 : state.tick) + (i * WHISTLE) / PUFFS + (side > 0 ? 4 : 0)) % WHISTLE) / WHISTLE; ctx.globalAlpha = 0.95 * (1 - u * u);
    putTuft(ctx, steam(), { sx: at.sx + side * (19 + 34 * Math.sqrt(u)) * k, sy: at.sy - (6 + 26 * u) * k }, (7 + 13 * u) * k, i + 2 * u);
  }
  ctx.restore();
}

Object.assign(LOOK, {
  urlo: (ctx, view, p, color) => drawShout(ctx, view, p, color, p.form ?? 'small'),
  sbroccoTotale: (ctx, view, p, color) => drawShout(ctx, view, p, color, 'whole'),
  pugnoTavolo: drawWave,
});
const BESIDE = { pugnoTavolo: drawDesk, cravattata: drawTie, sbroccoTotale: drawMore }, SAYS = { urlo: 'small', sbroccoTotale: 'whole' };
export default {
  // All that is painted for him, when he comes on the stage and not at the blow.
  paints(color) { for (const size of Object.keys(SAID)) for (const n of [0, 1]) balloon(size, color, n); SIGNS.forEach((_, i) => sign(i)); for (const half of ['', 'left', 'right']) desk(half); pulled(); chip(); page(); blush(); steam(); paintWave(); },
  // What is left where he strikes (index.js): of the desk, what he broke of it; of what he shouts, the signs.
  leaves(e, state, form, calm) {
    if (e.type === 'launch' && e.move === 'pugnoTavolo') { const f = state.fighters[e.idx]; return { x: f.x + f.facing * DESK.x, dir: f.facing, lasts: DESK.lasts, draw: drawBroken }; }
    return e.type === 'hit' && SAYS[e.move] && !e.blocked && !calm ? { x: e.x, y: e.y, dir: state.fighters[e.attacker].facing, size: form ?? SAYS[e.move], stop: getChar('germano').moves[e.move].projectile.hitstop, lasts: 46, draw: drawBurst } : null;
  },
  over(ctx, view, state, one, calm) { drawAnger(ctx, view, state, one, calm); if (one.f.action === 'attack') BESIDE[one.f.moveId]?.(ctx, view, one, getMove(one.f)); },
};
