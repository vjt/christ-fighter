import { getChar } from '../../data/roster.js';
import { getMove } from '../../sim/moves.js';
import { colorOf } from '../palette.js';
import { GRIP, LIES, LOOK, putTuft, shades, STEEL, timber, TOOLS, tuft } from '../props.js';
import { HELD } from '../tools.js';
import { worldToScreen } from '../view.js';
import { boneOf, disc, drawBits, glow, INK, inked, line, noise, painted, part, put, smooth, star, TAU } from './kit.js';

// Margherita: her cat, on her shoulder, on the floor and in his face; the stone that comes from the sky, the hole, the comet, and all of it on all sides; the pan, and what one sees after it.

const WARM = '#ffdf9a', params = getChar('margherita').carisma.params, numbers = (move) => { const m = getChar('margherita').moves[move]; return m.projectile ?? m.hazard ?? m.helper; };
const glint = () => painted('glint', 64, 64, (g) => { star(g, 31, 0.1); g.fillStyle = 'rgba(190, 210, 255, 0.9)'; g.fill(); g.rotate(Math.PI / 4); star(g, 15, 0.2); g.fillStyle = '#dfe8ff'; g.fill(); disc(g, 0, 0, 6, '#ffffff'); });
const halo = (color) => glow(`halo ${color}`, 120, 120, [[0, '#ffffff'], [0.2, color], [1, 'rgba(0, 0, 0, 0)']]);

// --- The cat -----------------------------------------------------------------------------------------------------------------------------------------
// Grey, with stripes; its ribbon says whose it is. Its feet are on y 0 of the picture, up is less. A limb is a thick line through its points; all of them once in ink, a little thicker, and then in fur.
const FUR = '#8d9096', DARK = '#55585f', PALE = '#d9cfbf', FLOOR = 24; // how far under the middle of the picture its feet are
const curve = (g, pts) => { g.beginPath(); g.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) { const last = i === pts.length - 2, [x, y] = pts[i], [u, v] = pts[i + 1]; g.quadraticCurveTo(x, y, last ? u : (x + u) / 2, last ? v : (y + v) / 2); } if (pts.length === 2) g.lineTo(...pts[1]); };
function paintCat(g, color, { limbs, stripes, head: [hx, hy, tilt], angry = false, shut = false }) {
  g.translate(0, FLOOR); for (const inkIt of [true, false]) for (const [wide, far, ...pts] of limbs) { curve(g, pts); g.lineWidth = wide + (inkIt ? 2.8 : 0); g.strokeStyle = inkIt ? INK : far ? '#6d7077' : FUR; g.stroke(); }
  for (const s of stripes) { curve(g, s); g.strokeStyle = DARK; g.lineWidth = 2.1; g.stroke(); }
  g.save(); g.translate(hx, hy); g.rotate(tilt);
  for (const [x, far] of [[4, true], [-5, false]]) { g.beginPath(); if (angry) { g.moveTo(x - 4, -5); g.lineTo(x - 11, -10); g.lineTo(x + 2, -8); } else { g.moveTo(x - 4, -6); g.lineTo(x - 2.5, -17); g.lineTo(x + 5, -7); } g.closePath(); g.fillStyle = far ? '#6d7077' : FUR; g.fill(); inked(g, 1.5); if (!far && !angry) { g.beginPath(); g.moveTo(x - 2, -8); g.lineTo(x - 1.4, -13); g.lineTo(x + 2, -8.4); g.closePath(); g.fillStyle = '#c98f86'; g.fill(); } }
  g.beginPath(); g.ellipse(0, 0, 10, 9, 0, 0, TAU); g.fillStyle = FUR; g.fill(); inked(g, 1.6); g.beginPath(); g.ellipse(6, 3.4, 5, 4, 0, 0, TAU); g.fillStyle = PALE; g.fill(); for (const x of [-4, -0.5, 3]) line(g, DARK, 1.6, x, -8.4, x + 0.6, -4.6); line(g, DARK, 1.6, -9, 1, -4.6, 1.8);
  if (shut) line(g, INK, 1.4, 0.6, -1, 5, -1); else { g.beginPath(); g.ellipse(2.8, -1.2, 3, angry ? 2 : 2.8, 0, 0, TAU); g.fillStyle = '#ffd23a'; g.fill(); inked(g, 1); g.fillStyle = INK; g.fillRect(2.6, -3.4, 1.4, 4.4); }
  disc(g, 10.4, 1.4, 1.5, '#b4574e'); if (angry) { g.beginPath(); g.ellipse(7.6, 5.4, 3, 2.8, 0, 0, TAU); g.fillStyle = '#7a1c22'; g.fill(); inked(g, 1); g.fillStyle = '#ffffff'; g.fillRect(6, 3, 1.4, 2.6); g.fillRect(9, 3, 1.2, 2.2); } for (const y of [2.6, 4.6]) line(g, 'rgba(255, 255, 255, 0.85)', 0.7, 7, y, 16, y - 1 + (y - 2.6));
  g.restore(); g.save(); g.translate(hx - 5, hy + 7.6); g.rotate(tilt + 0.5); g.beginPath(); g.ellipse(0, 0, 7.6, 2.5, 0, 0, TAU); g.fillStyle = color; g.fill(); inked(g, 1.2); g.restore();
}
const RUNS = 6; // pictures of a step
const CATS = {
  sits: { limbs: [[5.4, true, [5, -20], [9, -10], [9.4, -2]], [5, false, [-13, -5], [-24, -6], [-27, 6], [-23, 17]], [19, false, [-9, -11], [-5, -21], [2, -27]], [15, false, [-8, -8], [-5, -7]], [5.8, false, [1, -21], [4, -11], [4.6, -2.2]], [5, false, [-7, -2], [0, -2]]], stripes: [[[-17, -15], [-12, -16], [-9, -13]], [[-14, -22], [-9, -22], [-6, -18]], [[-9, -29], [-4, -28], [-2, -24]], [[-26, 0], [-23, 1]], [[-26, 8], [-22, 8]]], head: [8, -37, 0] },
  bristles: { limbs: [[5, true, [6, -15], [9, -8], [7, -1]], [5, true, [-6, -15], [-3, -8], [-4, -1]], [8, false, [-11, -20], [-20, -30], [-14, -46]], [17, false, [-8, -16], [-2, -34], [7, -19]], [5.4, false, [4, -15], [5, -8], [3, -1]], [5.4, false, [-10, -15], [-11, -8], [-8, -1]]], stripes: [[[-8, -29], [-5, -23]], [[-2, -33], [-1, -26]], [[5, -30], [3, -24]], [[-18, -30], [-13, -29]], [[-18, -38], [-12, -37]]], head: [11, -30, 0.1], angry: true },
  leaps: { limbs: [[5, true, [12, -22], [22, -17], [27, -10]], [5, true, [-18, -16], [-28, -14], [-36, -8]], [5, false, [-20, -18], [-32, -24], [-43, -20]], [15, false, [-18, -17], [-2, -24], [13, -25]], [5.6, false, [13, -27], [24, -33], [36, -30]], [5.6, false, [-17, -13], [-26, -8], [-33, 0]]], stripes: [[[-12, -26], [-10, -18]], [[-4, -29], [-3, -21]], [[5, -31], [5, -23]], [[-34, -25], [-32, -20]]], head: [22, -40, -0.15], angry: true },
};
const running = (n) => { // the front feet go together, and the hind ones after them; the back bends as they come under it
  const a = (n / RUNS) * TAU, bend = 4 * Math.sin(a), foot = (x, late, far) => { const p = a - late, dx = 15 * Math.cos(p), up = Math.max(0, 9 * Math.sin(p)); return [5, far, [x, -18], [x + dx * 0.2 + (x < 0 ? -4 : 3), -10], [x + dx, -1.6 - up]]; };
  return { limbs: [foot(15, 0.5, true), foot(-15, 3.5, true), [5, false, [-20, -21], [-32, -28 - bend], [-43, -23 + bend]], [15, false, [-15, -20], [0, -23 - bend], [15, -21]], foot(13, 0, false), foot(-17, 3, false)], stripes: [[[-10, -28], [-8, -20]], [[-2, -29], [-1, -21]], [[6, -29], [6, -21]], [[-33, -27], [-31, -22]]], head: [26, -28, 0.1] };
};
const cat = (color, how) => painted(`cat ${color} ${how}`, 104, 84, (g) => paintCat(g, color, typeof how === 'number' ? running(how) : how === 'blinks' ? { ...CATS.sits, shut: true } : CATS[how]));
const putCat = (ctx, view, color, how, x, y, dir, a = 0, k = 1) => put(ctx, view, cat(color, how), x, y + FLOOR * k, k, a, dir); // its feet are at `x`, `y`; `k`: how large it is of itself
const step = (x) => ((Math.floor(x / 13) % RUNS) + RUNS) % RUNS;

const LEAP = { back: 40, on: 14, wild: 0.35 }; // ticks: before it may strike again it runs to her, and jumps on her shoulder; of its patience, when its back goes up
const SEAT = { behind: 11, wide: 39, deep: 8, down: 11, wary: -5, beyond: 62 }; // units: behind the shoulder that is farther back; from one shoulder to the other, and how far back her back is when she stands sideways and they are one before the other; lower than her neck; with its back up it stands nearer; and past her head when she lies
const THROWN = [7, 20, 33]; // ticks after she let go of who she throws: it is on the floor, it jumps, it sits again
const isWary = (f) => f.carisma.near / params.patience > LEAP.wild || /hitstun|knockdown|held|dizzy/.test(f.action);
// A point of her as she is drawn, from the point of a bone: a finisher may have her flat, or turned about the middle of her body (cast.js).
function drawnAt({ f, body, size }, x, y) {
  const [wide, tall] = f.pressed ?? [1, 1], a = (f.turn ?? 0) * f.facing * body.facing, mid = 100 * size * tall, dx = x * wide, up = y * tall - mid;
  return [dx * Math.cos(a) + up * Math.sin(a), up * Math.cos(a) - dx * Math.sin(a) + mid];
}
// Where it sits: on the shoulder that is behind, however far she leans and turns; when she lies, on the floor by her head; and on the floor when she is as flat as paper, which has no shoulder.
function seatOf(one) {
  const { f, body, bones, size } = one, at = (id, end) => { const b = boneOf(bones, id); return drawnAt(one, b[`x${end}`], b[`y${end}`]); }, [x1, y1] = at('torso', 1), [x2, y2] = at('torso', 2), long = Math.hypot(x2 - x1, y2 - y1), up = [(x2 - x1) / long, (y2 - y1) / long];
  const both = ['armF_u', 'armB_u'].map((id) => { const [x, y] = at(id, 1); return (y - y2) * up[0] - (x - x2) * up[1]; }), turned = part(1 - ((both[0] - both[1]) / (SEAT.wide * size)) ** 2), far = Math.hypot(Math.max(...both), SEAT.deep * size * Math.sqrt(turned)) + (SEAT.behind + (isWary(f) ? SEAT.wary : 0)) * size, past = SEAT.beyond * size * part(1 - 2 * up[1]);
  return [f.x + body.facing * (x2 - up[1] * far + up[0] * past), f.pressed ? 0 : Math.max(0, f.y + y2 + up[0] * far + up[1] * past - SEAT.down * size)];
}
const arc = (from, to, high, u) => [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u + 4 * high * u * (1 - u)];
function drawCat(ctx, view, state, one, color, calm) {
  const { f, body } = one, dir = body.facing, seat = seatOf(one), out = state.bodies.find((b) => b.owner === f.idx), { away, near } = f.carisma;
  if (out) { (out.move === params.paw ? drawPaw : drawRun)(ctx, view, seat, out, color, calm); return; }
  if (away > 0) { // it comes back from behind her
    const t = LEAP.back - away, runs = LEAP.back - LEAP.on, foot = [f.x - 46 * dir, 0]; if (t < 0) return;
    if (t < runs) { const x = foot[0] - 7 * dir * (runs - t); ctx.save(); ctx.globalAlpha = part(t / 8); putCat(ctx, view, color, step(x * dir), x, 0, dir); ctx.restore(); return; }
    putCat(ctx, view, color, 'leaps', ...arc(foot, seat, 24, (t - runs) / LEAP.on), dir, -0.5); return;
  }
  const m = f.action === 'attack' ? getMove(f) : null; if (m === getChar('margherita').moves.zampata && f.actionTick < m.startup) { const u = f.actionTick / m.startup; putCat(ctx, view, color, u < 0.3 ? 'bristles' : 'leaps', ...arc(seat, [f.x + m.helper.x * dir, 0], 16, u), dir, 0.7 * u); return; }
  if (m?.kind === 'throw' && f.moveConnect === 'hit') { const spot = [f.x - 54 * f.facing, 0], t = m.hitstop - state.hitstop + Math.max(0, f.actionTick - m.startup - m.active), [lands, goes, sits] = THROWN; // it gets out of the way, looks, and comes back
    if (t >= sits) putCat(ctx, view, color, 'sits', ...seat, dir); else if (t >= lands && t < goes) putCat(ctx, view, color, 'sits', ...spot, f.facing); else { const u = t < lands ? t / lands : (sits - t) / (sits - goes); putCat(ctx, view, color, 'leaps', ...arc(seat, spot, 22, u), t < lands ? -f.facing : f.facing, t < lands ? 0.5 * u : -0.4); } return; }
  if (f.pressed && f.y > 0) { putCat(ctx, view, color, step(seat[0] * dir), ...seat, dir); return; } // flat, and something carries her: it runs along
  const wild = near / params.patience, wary = isWary(f), shakes = calm || !wary ? 0 : (0.5 + 1.5 * wild) * Math.sin(1.9 * state.tick); putCat(ctx, view, color, wary ? 'bristles' : state.tick % 190 < 8 ? 'blinks' : 'sits', seat[0] + shakes, seat[1], dir, 0, f.scale ?? 1);
}
function drawRun(ctx, view, seat, b, color, calm) {
  if (!calm) for (const i of [0, 1, 2]) { const u = ((b.tick + 4 * i) % 12) / 12; ctx.save(); ctx.globalAlpha = 0.6 * (1 - u); putTuft(ctx, tuft('dust', '214, 190, 156', '150, 122, 90'), worldToScreen(view, b.x - b.facing * (30 + 40 * u), 5 + 9 * u), (6 + 9 * u) * view.scale, i + u); ctx.restore(); }
  putCat(ctx, view, color, step(b.tick * numbers(b.move).vx), b.x, 0, b.facing);
}
const PAWS = 36; // units from its feet to the end of its paw, ahead
function drawPaw(ctx, view, seat, b, color) {
  const { startup, active, recovery, hitbox: { x, y, w, h } } = numbers(b.move), front = b.x + b.facing * (x + w / 2), at = [front - b.facing * PAWS, y - 4], since = b.tick - startup;
  if (since < 0) { const u = part((b.tick + 1) / startup); putCat(ctx, view, color, 'leaps', ...arc(seat, at, 12, u * u), b.facing, -0.25 * (1 - u)); return; }
  drawClaws(ctx, view, { x: b.x + b.facing * (x + w * 0.22), y: y + h / 2, dir: b.facing, color }, since); const u = part((since - active) / recovery); putCat(ctx, view, color, 'leaps', at[0] + b.facing * 12 * u, at[1] * (1 - u * u), b.facing, 0.35 * u);
}
const CLAWS = 14; // ticks
function drawClaws(ctx, view, { x, y, dir, color }, t) {
  const u = part((t + 1) / 4), gone = part((t - 4) / (CLAWS - 4)); if (gone >= 1) return; const k = view.scale, c = worldToScreen(view, x, y); ctx.save(); ctx.translate(c.sx, c.sy); ctx.scale(dir * k, k); ctx.globalAlpha = 1 - gone; ctx.lineCap = 'round';
  for (const [wide, paint] of [[7, INK], [4.4, color], [1.8, '#ffffff']]) { ctx.strokeStyle = paint; ctx.lineWidth = wide * (1 - 0.6 * gone); for (const i of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(-22 + 13 * i, -26); ctx.quadraticCurveTo(14 + 13 * i, -14, -22 + 13 * i + 34 * u, -26 + 54 * u); ctx.stroke(); } }
  ctx.restore();
}
// It has struck, or nobody was there: it lands, and runs away behind her.
const OFF = 44;
function drawOff(ctx, view, { x, y, dir, color, claws }, t) {
  if (claws) drawClaws(ctx, view, claws, t); const falls = Math.sqrt(y / 0.5), lands = Math.max(0, t - falls), at = x - dir * (2.5 * Math.min(t, falls) + 8 * lands); ctx.save(); ctx.globalAlpha = 1 - (t / OFF) ** 3;
  if (t < falls) putCat(ctx, view, color, 'leaps', at, y - 0.5 * t * t, dir, 0.3); else putCat(ctx, view, color, step(8 * lands), at, 0, -dir); ctx.restore();
}

// --- The stone ------------------------------------------------------------------------------------------------------------------------------------------
const stone = () => painted('stone', 56, 56, (g) => {
  const all = () => { g.beginPath(); for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU, r = 22 + 3.4 * Math.sin(5 * a + 1) * noise(i + 3) + 2 * noise(i); g.lineTo(r * Math.cos(a), r * Math.sin(a)); } g.closePath(); }; all(); g.fillStyle = shades(g, -16, -18, 14, 20, [[0, '#a07c62'], [0.45, '#6b4a3a'], [1, '#34201c']]); g.fill();
  g.save(); all(); g.clip(); for (const [x, y, r] of [[-8, -8, 6], [9, -2, 7.4], [-5, 10, 5.4], [6, -16, 3.6], [-17, 3, 3.6], [11, 14, 4]]) { disc(g, x, y, r, '#3b231c'); g.strokeStyle = '#c39a78'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, r, 0.4, 2.6); g.stroke(); } for (const c of [[-22, -4, -10, 1, -2, -2, 2, 6, 14, 5], [2, 6, 0, 16, 6, 24], [-2, -2, 1, -12, -4, -24]]) { line(g, '#ff7a1e', 2.8, ...c); line(g, '#ffe28a', 1.1, ...c); } g.restore(); all(); inked(g, 2.6);
});
const flame = () => painted('flame', 150, 64, (g) => { // its head is at the right, 25 from the end
  for (const [color, w, far] of [['rgba(214, 52, 20, 0.75)', 29, 74], ['#ff8a22', 22, 56], ['#ffd85a', 14, 36]]) { g.beginPath(); g.arc(50, 0, w, -Math.PI / 2, Math.PI / 2); g.quadraticCurveTo(16, w * 1.05, 50 - far * 0.62, w * 0.45); g.quadraticCurveTo(26, w * 0.4, 50 - far * 1.62, 0); g.quadraticCurveTo(18, -w * 0.2, 50 - far, -w * 0.62); g.quadraticCurveTo(30, -w * 0.9, 50, -w); g.closePath(); g.fillStyle = color; g.fill(); }
});
function drawStone(ctx, view, p) {
  const { life } = numbers(p.move), age = life - p.life, a = Math.atan2(-p.vy, p.vx), y = p.y + p.h / 2, dir = Math.sign(p.vx) || 1, k = part((age + 3) / 6), flick = 1 + 0.08 * Math.sin(1.7 * age);
  put(ctx, view, flame(), p.x - 50 * Math.cos(a) * k, y + 50 * Math.sin(a) * k, k * flick, dir > 0 ? a : Math.PI - a, dir); put(ctx, view, stone(), p.x, y, k, 0.16 * age, dir);
}
const EARTHY = ['#6b4a3a', '#34201c', '#ff8a22', '#a07c62'], LANDS = 30;
function drawLanded(ctx, view, it, t) { ctx.save(); for (let i = 0; i < 6; i++) { const u = t / LANDS; ctx.globalAlpha = 0.7 * (1 - u); putTuft(ctx, tuft('dust', '214, 190, 156', '150, 122, 90'), worldToScreen(view, it.x + (i - 2.5) * (12 + 14 * u), it.y + 8 + 18 * u * noise(i)), (12 + 16 * u) * view.scale, i + u); } ctx.restore(); drawBits(ctx, view, it, t); }
// Before it comes: a star, up there, that was not there, and it grows.
function drawSign(ctx, view, { f, body }, m) { const u = f.actionTick / m.startup; if (u >= 1) return; const { x, y, h } = m.projectile; put(ctx, view, glint(), f.x + body.facing * x, y + h / 2 + 34 * (1 - u), 0.2 + 0.9 * u * u, 1.2 * u); }

// --- The comet, from below ---------------------------------------------------------------------------------------------------------------------------------
const tail = (color) => painted(`tail ${color}`, 130, 60, (g) => { // its head is at the right, 28 from the end
  for (const [fill, w, far] of [[color, 24, 100], ['#bfe2ff', 16, 82], ['#ffffff', 8, 60]]) { g.globalAlpha = w > 20 ? 0.6 : 0.85; g.beginPath(); g.moveTo(37, -w); g.quadraticCurveTo(0, -w * 0.9, 37 - far, -w * 0.5); g.quadraticCurveTo(14 - far * 0.4, -w * 0.1, 30 - far, w * 0.15); g.quadraticCurveTo(6 - far * 0.3, w * 0.3, 40 - far, w * 0.72); g.quadraticCurveTo(4, w * 0.9, 37, w); g.arc(37, 0, w, Math.PI / 2, -Math.PI / 2, true); g.closePath(); g.fillStyle = fill; g.fill(); }
});
const comet = () => painted('comet', 60, 60, (g) => { star(g, 29, 0.5, 5); g.fillStyle = shades(g, -10, -20, 12, 22, [[0, '#ffffff'], [0.5, '#cfe8ff'], [1, '#7db4f4']]); g.fill(); g.strokeStyle = '#1b3560'; g.lineWidth = 2.6; g.stroke(); disc(g, -4, -5, 5, '#ffffff'); });
function drawComet(ctx, view, p, color) {
  const age = numbers(p.move).life - p.life, a = Math.atan2(-p.vy, Math.abs(p.vx)), dir = Math.sign(p.vx) || 1, y = p.y + p.h / 2, k = part((age + 4) / 6), way = [Math.cos(a) * dir, -Math.sin(a)];
  put(ctx, view, tail(color), p.x - 37 * k * way[0], y - 37 * k * way[1], k, a, dir); put(ctx, view, comet(), p.x, y, k, 0.22 * age, dir);
}
const SPARKS = 26;
function drawSparks(ctx, view, { x, y, n = 7, far = 1 }, t) { const u = t / SPARKS; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.4, r = (12 + 62 * (1 - (1 - u) ** 2)) * far * (0.7 + 0.5 * noise(i)); put(ctx, view, glint(), x + r * Math.cos(a), y + r * Math.sin(a) - 20 * u * u, 0.62 * (1 - u) * (0.6 + 0.6 * noise(i + 5)), 2 * u + i); } }

// --- The hole ---------------------------------------------------------------------------------------------------------------------------------------------------
const hole = () => glow('hole', 120, 140, [[0, '#000000'], [0.52, '#030008'], [0.64, 'rgba(26, 8, 52, 0.94)'], [0.82, 'rgba(60, 26, 120, 0.4)'], [1, 'rgba(60, 26, 120, 0)']]);
const swirl = (color) => painted(`swirl ${color}`, 132, 132, (g) => { for (let i = 0; i < 6; i++) { g.save(); g.rotate((i / 6) * TAU); g.beginPath(); g.moveTo(34, 0); g.quadraticCurveTo(46, 26, 26, 52); g.quadraticCurveTo(40, 24, 28, 6); g.closePath(); g.fillStyle = i % 3 === 0 ? color : i % 3 === 1 ? '#ffb347' : '#fff0c0'; g.fill(); g.restore(); } g.beginPath(); g.arc(0, 0, 33, 0, TAU); g.strokeStyle = '#ffd27a'; g.lineWidth = 5; g.stroke(); g.strokeStyle = '#fffbe8'; g.lineWidth = 2; g.stroke(); });
const hazy = (z, whole) => part((whole - z.life + 2) / 6) * part(z.life / 6);
const EDGE = 42, LINES = { n: 12, far: 230, long: 0.36, wide: 5, takes: 28, fan: 1.3 }; // units from the middle to where they end, and how far off they begin; of the way, how long one is; ticks; radians
function drawHole(ctx, view, z, color, { calm }) {
  const { life, h } = numbers(z.move), y = z.y + h / 2, open = smooth(hazy(z, life)), age = calm ? 0 : life - z.life, k = view.scale, tall = z.h / z.w;
  ctx.save(); for (let i = 0; i < LINES.n; i++) { // from both sides, as it pulls from both: faster and faster, thick where they go to, and round with the swirl at the end; with less motion they are straight, and stay
    const { far, long, wide, takes, fan } = LINES, u = ((age / takes + noise(i)) % 1) * (1 + long), from = (i % 2 ? 0 : Math.PI) + fan * ((Math.floor(i / 2) + 0.5) / (LINES.n / 2) - 0.5), edges = [[], []];
    for (let n = 0; n <= 4; n++) { const v = part(u - long + (long * n) / 4), r = EDGE + far * (1 - v ** 1.6), a = from + (calm ? 0 : 1.4 * v ** 3), half = (wide * n) / 8; edges.forEach((e, k) => e.push([z.x + r * Math.cos(a) - (k ? half : -half) * Math.sin(a), Math.max(4, y + 0.8 * r * Math.sin(a) + (k ? half : -half) * Math.cos(a))])); }
    ctx.globalAlpha = 0.85 * open * part(4 * u) * part((1 + long - u) / long); ctx.fillStyle = i % 4 === 1 ? color : i % 4 === 2 ? '#ffb347' : '#fff0c0'; ctx.beginPath(); for (const [x, up] of [...edges[0], ...edges[1].reverse()]) { const at = worldToScreen(view, x, up); ctx.lineTo(at.sx, at.sy); } ctx.fill();
  } ctx.restore();
  const c = worldToScreen(view, z.x, y), layer = (img, s, a) => { const [w, high] = img.units; ctx.save(); ctx.translate(c.sx, c.sy); ctx.scale(s * k * open, s * k * open); if (img === hole()) ctx.drawImage(img, -w / 2, -high / 2, w, high); else { ctx.scale(1, tall); ctx.rotate(a); ctx.drawImage(img, -w / 2, -high / 2, w, high); } ctx.restore(); };
  layer(hole(), 1, 0); layer(swirl(color), 0.93 + 0.03 * Math.sin(0.4 * age), -0.17 * age); // its arms come after it as it turns: the other way it would throw out
}
const EATEN = 16;
function drawEaten(ctx, view, { p, look, color, to: [x, y] }, t) { // it goes round once, smaller and smaller
  const u = t / EATEN, k = (1 - u) ** 1.4, c = worldToScreen(view, x, y); if (k <= 0) return; ctx.save(); ctx.translate(c.sx, c.sy); ctx.rotate(4.5 * u * u); ctx.scale(k, k); ctx.translate(-c.sx, -c.sy); look(ctx, view, p, color); ctx.restore();
}

// --- All of it, on all sides -----------------------------------------------------------------------------------------------------------------------------------
// A shell: she is seen in the middle of it.
const nova = (color) => painted(`nova ${color}`, 440, 260, (g) => { for (const [n, r, thin, fill] of [[17, 1, 0.52, color], [13, 0.86, 0.5, '#ffb347'], [11, 0.66, 0.55, '#ffe89a'], [9, 0.42, 0.62, '#ffffff']]) { g.save(); g.scale(214, 126); star(g, r, thin, n); g.restore(); g.globalAlpha = fill === color ? 0.6 : 0.8; g.fillStyle = fill; g.fill(); } g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; g.translate(0, -12); g.scale(0.56, 1); const f = g.createRadialGradient(0, 0, 40, 0, 0, 128); f.addColorStop(0, 'rgba(0, 0, 0, 0.92)'); f.addColorStop(0.4, 'rgba(0, 0, 0, 0.7)'); f.addColorStop(1, 'rgba(0, 0, 0, 0)'); g.fillStyle = f; g.fillRect(-220, -220, 440, 440); });
const AFTER = 22; // ticks
function drawNova(ctx, view, { f, bones }, m, { color, calm }) {
  const t = f.actionTick, { y, w, h } = m.hitbox, since = t - m.startup, torso = boneOf(bones, 'torso'), chest = f.y + (torso.y1 + torso.y2) / 2, mid = y + h / 2;
  if (since < 0) { const u = t / m.startup; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.8 * u, r = 170 * (1 - u) ** 1.5 + 10; put(ctx, view, glint(), f.x + r * Math.cos(a), Math.max(6, chest + 0.7 * r * Math.sin(a)), 0.3 + 0.3 * u, a); } put(ctx, view, halo(color), f.x, chest, 0.2 + 0.9 * u); return; }
  if (since > m.active + AFTER) return; const out = 0.96 + 0.04 * part(since / 3), gone = part((since - m.active) / AFTER), k = view.scale, c = worldToScreen(view, f.x, mid);
  ctx.save(); ctx.globalAlpha = (calm ? 0.45 : 0.85) * (1 - gone) ** 1.6; put(ctx, view, nova(color), f.x, mid, out * (w / 420), 0.02 * since); ctx.globalAlpha = 1 - gone;
  ctx.lineWidth = (9 - 7 * gone) * k; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(c.sx, c.sy, (w / 2) * out * k, (h / 2) * out * k, 0, 0, TAU); ctx.stroke(); ctx.lineWidth = 3 * k; ctx.strokeStyle = color; ctx.stroke(); ctx.restore();
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + noise(i), r = 0.5 * out * (0.8 + 0.3 * noise(i + 3)) * (1 + 0.12 * gone); put(ctx, view, i % 3 ? glint() : comet(), f.x + w * r * Math.cos(a), Math.max(8, mid + h * r * Math.sin(a) - 26 * gone * gone), (i % 3 ? 0.6 : 0.5) * (1 - gone), 0.2 * since + i); }
}

// --- The pan, and the stars ----------------------------------------------------------------------------------------------------------------------------------------
function pan(g, dented) {
  timber(g, -7, -2.8, 24, 5.6, 2.6); inked(g, 1); g.fillStyle = shades(g, 0, -2, 0, 2, STEEL); g.fillRect(15, -2, 14, 4); g.strokeRect(15, -2, 14, 4);
  disc(g, 45, 0, 18, shades(g, 30, -16, 58, 18, [[0, '#c3cad0'], [1, '#59616a']])); inked(g, 2.2); disc(g, 45, 0, 13.6, shades(g, 34, -12, 56, 14, [[0, '#565e67'], [1, '#868e97']])); g.strokeStyle = 'rgba(255, 255, 255, 0.55)'; g.lineWidth = 1.6; g.beginPath(); g.arc(45, 0, 15.8, 3.4, 4.9); g.stroke();
  if (!dented) return; g.fillStyle = '#b4bcc4'; g.beginPath(); g.ellipse(45, 0, 9.4, 11, 0, 0, TAU); g.fill(); for (const y of [-4, 4]) { disc(g, 42, y, 2, '#23262c'); } g.fillStyle = '#dfe4e8'; g.beginPath(); g.ellipse(47, 0, 3.6, 2, 0, 0, TAU); g.fill(); line(g, '#23262c', 1.8, 51, -4, 52.4, 0, 51, 4); // his face
}
Object.assign(TOOLS, { pan: { box: [-8, -20, 72, 40], paint: (g) => pan(g, false) }, dented: { box: [-8, -20, 72, 40], paint: (g) => pan(g, true) } });
HELD.push('pan', 'dented'); Object.assign(GRIP, { panHits: 0 });
const PLANETS = [['#e8a04a', '#fff0c0', true], ['#d9503a', '#ffb09a'], ['#5aa0e8', '#dff0ff'], ['#d8d4c8', '#ffffff'], ['#6cbf7a', '#e0ffe0', true]];
const planet = (i) => painted(`planet ${i}`, 34, 22, (g) => { const [dark, light, ring] = PLANETS[i]; disc(g, 0, 0, 7.6, shades(g, -5, -6, 5, 7, [[0, light], [1, dark]])); inked(g, 1.6); if (ring) { g.save(); g.rotate(-0.3); g.beginPath(); g.ellipse(0, 0, 14, 4, 0, -0.35, Math.PI + 0.35); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); g.strokeStyle = WARM; g.lineWidth = 2; g.stroke(); g.restore(); } });
const DIZZY = 52; // ticks
function drawPlanets(ctx, view, { idx }, t, { cast, calm }) {
  const one = cast.find(({ f }) => f.idx === idx); if (!one || one.gone) return; const { f, body, bones, size } = one, head = boneOf(bones, 'head') ?? boneOf(bones, 'torso'), k = part(t / 6) * part((DIZZY - t) / 10), turn = calm ? 0.5 : 0.17 * t;
  for (let i = 0; i < PLANETS.length; i++) { const a = turn + (i / PLANETS.length) * TAU, x = Math.cos(a), z = Math.sin(a); if (z > 0 && Math.abs(x) < 0.55) continue; put(ctx, view, planet(i), f.x + body.facing * head.x2 + 40 * size * x, f.y + head.y2 - (4 - 11 * z) * size, k * (1 - 0.25 * z)); } // who is behind his head is not seen
}

Object.assign(LOOK, { meteora: drawStone, cometa: drawComet });
Object.assign(LIES, { buco: { over: true, draw: drawHole } });
const BESIDE = { meteora: drawSign, supernova: drawNova };
export default {
  paints(color) { for (const how of ['sits', 'blinks', 'bristles', 'leaps', ...Array(RUNS).keys()]) cat(color, how); glint(); halo(color); stone(); flame(); tail(color); comet(); hole(); swirl(color); nova(color); tuft('dust', '214, 190, 156', '150, 122, 90'); PLANETS.forEach((_, i) => planet(i)); },
  over(ctx, view, state, one, calm) { const { f } = one, color = colorOf(state, f.idx); drawCat(ctx, view, state, one, color, calm); if (f.action === 'attack' && !f.plain) BESIDE[f.moveId]?.(ctx, view, one, getMove(f), { calm, color }); },
  leaves(e, state) {
    if (e.type !== 'hit') return null; const color = colorOf(state, e.attacker), dir = Math.sign(state.fighters[e.defender].x - state.fighters[e.attacker].x) || 1;
    if (e.move === 'zampata' || e.move === params.paw) return { x: e.x - 24 * dir, y: e.move === 'zampata' ? 10 : 100, dir, color, claws: { x: e.x, y: e.y, dir, color }, lasts: OFF, draw: drawOff };
    if (e.move === 'meteora') return { x: e.x, y: Math.max(0, e.y - 20), dir: 0, colors: EARTHY, size: 1.5, n: 9, lasts: LANDS, draw: drawLanded };
    if (e.move === 'cometa') return { x: e.x, y: e.y, lasts: SPARKS, draw: drawSparks };
    return e.move === 'H' && !e.blocked ? { idx: e.defender, lasts: DIZZY, draw: drawPlanets } : null;
  },
  ends(p, state) {
    const color = colorOf(state, p.owner);
    if (p.facing) return { x: p.x + (p.move === params.paw ? 90 * p.facing : 0), y: 0, dir: p.facing, color, lasts: OFF, draw: drawOff }; // the cat
    if (p.move === 'meteora') return { x: p.x, y: p.y, colors: EARTHY, size: 1.5, n: 9, lasts: LANDS, draw: drawLanded };
    return p.move === 'cometa' ? { x: p.x, y: p.y + p.h / 2, lasts: SPARKS, draw: drawSparks } : null;
  },
  eats: (p, z, color) => ({ p: { ...p }, look: LOOK[p.move], color, to: [z.x, z.y + z.h / 2], lasts: EATEN, draw: drawEaten }),
};
