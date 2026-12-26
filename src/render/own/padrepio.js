import { getChar } from '../../data/roster.js';
import { getMove } from '../../sim/moves.js';
import { colorOf } from '../palette.js';
import { LIES, LOOK, putTuft, tuft } from '../props.js';
import { worldToScreen } from '../view.js';
import { boneOf, glow, INK, inked, line, noise, painted, part, put, smooth, star, TAU } from './kit.js';

// Padre Pio: the light in his palms, as long as he can pay for it; the one that he throws, and all there is; the other one of him, who comes and goes in light; the violets; the hand that presses
// to the floor; the sole of his sandal, and the cord of his habit.

const HIM = getChar('padrepio'), { stimmate: { projectile: RAY }, viole: { hazard: BED }, H: LASH } = HIM.moves, dust = () => tuft('dust', '214, 190, 156', '150, 122, 90');
const bright = () => glow('bright', 120, 120, [[0, '#ffffff'], [0.18, '#fff6d0'], [0.42, 'rgba(255, 206, 92, 0.75)'], [1, 'rgba(255, 170, 60, 0)']]);
const flare = () => painted('flare', 200, 120, (g) => { g.save(); g.scale(1, 0.56); star(g, 98, 0.05); g.restore(); g.fillStyle = 'rgba(255, 246, 208, 0.95)'; g.fill(); g.rotate(Math.PI / 4); star(g, 34, 0.14); g.fill(); });
const pale = () => glow('pale', 120, 120, [[0, 'rgba(240, 232, 255, 0.95)'], [0.4, 'rgba(206, 176, 255, 0.6)'], [1, 'rgba(160, 130, 240, 0)']]);
// Light that stands on the floor: `w` by `h`, all of it at the bottom, nothing at the top and at the sides.
const shaft = (name, core, edge) => painted(name, 100, 240, (g) => {
  const up = g.createLinearGradient(0, -120, 0, 120), across = g.createLinearGradient(-50, 0, 50, 0); up.addColorStop(0, 'rgba(255, 255, 255, 0)'); up.addColorStop(0.45, edge); up.addColorStop(1, core); g.fillStyle = up; g.fillRect(-50, -120, 100, 240);
  for (let i = 0; i <= 10; i++) { const u = 1 - Math.abs(i - 5) / 5; across.addColorStop(i / 10, `rgba(0, 0, 0, ${u * u * (3 - 2 * u)})`); } g.globalCompositeOperation = 'destination-in'; g.fillStyle = across; g.fillRect(-50, -120, 100, 240);
});
const golden = () => shaft('golden', 'rgba(255, 246, 206, 0.95)', 'rgba(255, 214, 110, 0.55)'), ghostly = () => shaft('ghostly', 'rgba(232, 222, 255, 0.95)', 'rgba(186, 160, 255, 0.55)');
const stand = (ctx, view, img, x, y, wide, high) => { const c = worldToScreen(view, x, y), k = view.scale; ctx.drawImage(img, c.sx - (wide / 2) * k, c.sy - high * k, wide * k, high * k); };
const palmsOf = ({ f, body, bones }) => ['armF_l', 'armB_l'].map((id) => boneOf(bones, id)).map((b) => { const long = Math.hypot(b.x2 - b.x1, b.y2 - b.y1), more = 6 / long; return [f.x + body.facing * (b.x2 + more * (b.x2 - b.x1)), f.y + b.y2 + more * (b.y2 - b.y1)]; });
const between = ([[a, b], [c, d]]) => [(a + c) / 2, (b + d) / 2];

// --- His palms ---------------------------------------------------------------------------------------------------------------------------------------
// They shine while he has more than a light costs, the more the more he has.
const canPay = (f) => f.hp > RAY.cost;
function drawPalms(ctx, view, f, one, tick, calm) {
  if (!canPay(f)) return; const has = f.hp / HIM.stats.hp, beats = calm ? 1 : 1 + 0.1 * Math.sin(0.12 * tick);
  ctx.save(); ctx.globalAlpha = 0.4 + 0.45 * has; for (const [x, y] of palmsOf(one)) put(ctx, view, bright(), x, y, (0.13 + 0.15 * has) * beats); ctx.restore();
}
// What he gives for it: out of his chest and into his hands.
function drawGiven(ctx, view, one, to, u, many) {
  const { f, body, bones } = one, { x1, y1, x2, y2 } = boneOf(bones, 'torso'), from = [f.x + body.facing * (x1 + 0.7 * (x2 - x1)), f.y + y1 + 0.7 * (y2 - y1)];
  for (let i = 0; i < many; i++) { const t = (u * 1.6 - (i / many) * 0.9) / 0.7; if (t <= 0 || t >= 1) continue; const bend = 34 * Math.sin(Math.PI * t) * (noise(i) - 0.3), s = smooth(t); put(ctx, view, bright(), from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s + bend, 0.16 + 0.1 * noise(i + 5)); }
}
function drawGathers(ctx, view, one, m, { state }) {
  const u = one.f.actionTick / m.startup; if (u >= 1) return; const pays = canPay(state.fighters[one.f.idx]), [x, y] = between(palmsOf(one));
  if (pays) drawGiven(ctx, view, one, [x, y], u, 7); put(ctx, view, bright(), x, y, (pays ? 0.75 : 0.25) * u * u); if (pays) put(ctx, view, flare(), x, y, 0.5 * u ** 3, 0.5 * (1 - u));
}

// --- The light he throws -------------------------------------------------------------------------------------------------------------------------------
const beam = () => painted('beam', 170, 60, (g) => { // its head is at the right, 26 from the end
  for (const [fill, w, far] of [['rgba(255, 176, 56, 0.5)', 25, 142], ['rgba(255, 222, 120, 0.85)', 17, 118], ['#ffffff', 9, 84]]) { g.beginPath(); g.moveTo(59 - far, 0); g.quadraticCurveTo(30, -w * 0.5, 59, -w); g.arc(59, 0, w, -Math.PI / 2, Math.PI / 2); g.quadraticCurveTo(30, w * 0.5, 59 - far, 0); g.closePath(); g.fillStyle = fill; g.fill(); }
});
const faint = () => painted('faint', 74, 22, (g) => { for (const [fill, w, far] of [['rgba(240, 196, 60, 0.6)', 7, 60], ['#fff2b0', 3.4, 46]]) { g.beginPath(); g.moveTo(28 - far, 0); g.quadraticCurveTo(14, -w * 0.4, 28, -w); g.arc(28, 0, w, -Math.PI / 2, Math.PI / 2); g.quadraticCurveTo(14, w * 0.4, 28 - far, 0); g.closePath(); g.fillStyle = fill; g.fill(); } });
function drawRay(ctx, view, p) {
  const age = RAY.life - p.life, dir = Math.sign(p.vx) || 1, y = p.y + p.h / 2, k = part((age + 3) / 6);
  if (p.form === 'weak') { ctx.save(); ctx.globalAlpha = 0.55 + 0.45 * noise(age >> 1); put(ctx, view, faint(), p.x - 14 * dir, y, k, 0, dir); ctx.restore(); return; } // as a lamp that is about to go out
  put(ctx, view, beam(), p.x - 59 * k * dir, y, k, 0, dir); put(ctx, view, bright(), p.x, y, k * (0.86 + 0.05 * (age % 4 < 2 ? 1 : -1))); put(ctx, view, flare(), p.x, y, k * (0.62 + 0.08 * Math.sin(1.3 * age)));
}
const BURSTS = 18;
function drawBurst(ctx, view, { x, y, size = 1 }, t) {
  const u = t / BURSTS, out = 1 - (1 - u) ** 2, k = view.scale, c = worldToScreen(view, x, y); ctx.save(); ctx.globalAlpha = 1 - u * u; put(ctx, view, bright(), x, y, size * (0.8 + 0.9 * out)); put(ctx, view, flare(), x, y, size * (0.7 + 0.8 * out));
  ctx.strokeStyle = '#ffe9a0'; ctx.lineCap = 'round'; ctx.lineWidth = 3.4 * (1 - u) * size * k; ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.3, r = (18 + 66 * out) * size * k * (0.75 + 0.4 * noise(i)); ctx.moveTo(c.sx + 0.6 * r * Math.cos(a), c.sy + 0.6 * r * Math.sin(a)); ctx.lineTo(c.sx + r * Math.cos(a), c.sy + r * Math.sin(a)); } ctx.stroke(); ctx.restore();
}
const FIZZLES = 16;
function drawFizzle(ctx, view, { x, y }, t) { const u = t / FIZZLES; ctx.save(); ctx.globalAlpha = 0.6 * (1 - u); for (const i of [0, 1, 2]) putTuft(ctx, tuft('steam', '226, 231, 240', '158, 170, 194'), worldToScreen(view, x + 8 * (i - 1), y + 26 * u + 5 * i), (6 + 7 * u) * view.scale, i + u); ctx.restore(); }

// --- All the light there is ------------------------------------------------------------------------------------------------------------------------------
// Its edges are brighter than its middle: who stands in it is seen.
const flood = () => painted('flood', 8, 128, (g) => { const f = g.createLinearGradient(0, -64, 0, 64); for (const [at, color] of [[0, 'rgba(255, 170, 50, 0)'], [0.08, 'rgba(255, 196, 84, 0.7)'], [0.17, '#fff3c4'], [0.27, 'rgba(255, 232, 160, 0.62)'], [0.5, 'rgba(255, 255, 246, 0.72)']]) { f.addColorStop(at, color); f.addColorStop(1 - at, color); } g.fillStyle = f; g.fillRect(-4, -64, 8, 128); });
const FADES = 18; // ticks
function drawMiracle(ctx, view, one, m, { calm }) {
  const { f, body } = one, { x, y, w, h } = m.hitbox, since = f.actionTick - m.startup, dir = body.facing, k = view.scale, palms = palmsOf(one), [px, py] = between(palms);
  if (since < 0) { const u = f.actionTick / m.startup; drawGiven(ctx, view, one, [px, py], u, 9); put(ctx, view, bright(), px, py, 0.25 + 0.95 * u * u); put(ctx, view, flare(), px, py, 0.3 + 0.7 * u * u, 0.3 * u); return; }
  if (since >= m.active + FADES) return; const gone = part((since - m.active) / FADES), high = h * (1.14 + (calm ? 0 : 0.05 * Math.sin(1.9 * since))) * (1 - gone) ** 1.6, mid = f.y + y + h / 2, from = worldToScreen(view, px, mid), end = worldToScreen(view, f.x + dir * (x + w / 2), mid), wide = Math.abs(end.sx - from.sx);
  ctx.save(); ctx.globalAlpha = (calm ? 0.6 : 0.92) * (1 - gone * gone); ctx.drawImage(flood(), Math.min(from.sx, end.sx), from.sy - (high / 2) * k, wide, high * k);
  if (!calm) { ctx.lineCap = 'round'; for (let i = 0; i < 12; i++) { const at = (noise(i) + 0.09 * since) % 1, off = (noise(i + 20) - 0.5) * 0.8 * high, long = (50 + 90 * noise(i + 9)) * k, sx = from.sx + dir * at * wide; ctx.globalAlpha = 0.7 * (1 - gone); ctx.strokeStyle = i % 3 ? '#ffffff' : '#ffd66b'; ctx.lineWidth = (1.4 + 2 * noise(i + 3)) * k; ctx.beginPath(); ctx.moveTo(sx, from.sy - off * k); ctx.lineTo(sx + dir * long, from.sy - off * k); ctx.stroke(); } }
  ctx.globalAlpha = 1 - gone; put(ctx, view, bright(), px, mid, (1.5 - 0.9 * gone) * (h / 110)); put(ctx, view, flare(), px, mid, 1.1 * (1 - gone)); ctx.restore();
}

// --- The other one of him -------------------------------------------------------------------------------------------------------------------------------------
// He is there in a light that goes out, and he goes in one. The light says where he is before he strikes.
const COMES = 14;
function drawComes(ctx, view, { x }, t) {
  const u = t / COMES; if (u >= 1) return; const c = worldToScreen(view, x, 0), k = view.scale; ctx.save(); ctx.globalAlpha = (1 - u) ** 1.2; stand(ctx, view, ghostly(), x, 0, 92 * (1 - 0.6 * u), 250); put(ctx, view, pale(), x, 104, 1.5 - 0.6 * u);
  ctx.strokeStyle = '#e4d6ff'; ctx.lineWidth = 3 * (1 - u) * k; ctx.beginPath(); ctx.ellipse(c.sx, c.sy, (20 + 46 * u) * k, (5 + 11 * u) * k, 0, 0, TAU); ctx.stroke(); ctx.restore();
}

// --- Up, with his feet together ----------------------------------------------------------------------------------------------------------------------------------
function drawRises(ctx, view, { f }, m, { calm }) {
  const up = f.y > 0 || f.actionTick < m.startup, much = up ? part(f.actionTick / m.startup) : part((2 * f.stun) / m.landRecovery - 1); if (much <= 0) return;
  ctx.save(); ctx.globalAlpha = 0.85 * much; stand(ctx, view, golden(), f.x, 0, 120, f.y + 260); if (f.y > 0) { ctx.globalAlpha = 0.9; put(ctx, view, bright(), f.x, f.y + 2, 0.5); const c = worldToScreen(view, f.x, f.y), k = view.scale; ctx.strokeStyle = '#fff0b8'; ctx.lineCap = 'round'; ctx.lineWidth = 2.4 * k; ctx.beginPath(); for (const i of [-2, -1, 0, 1, 2]) { const long = 18 + (calm ? 8 : 16 * noise(i + 7 + (f.actionTick >> 1))), a = 0.24 * i; ctx.moveTo(c.sx + 10 * Math.sin(a) * k, c.sy + 10 * Math.cos(a) * k); ctx.lineTo(c.sx + long * 1.6 * Math.sin(a) * k, c.sy + long * 1.6 * Math.cos(a) * k); } ctx.stroke(); }
  ctx.restore();
}

// --- Violets -------------------------------------------------------------------------------------------------------------------------------------------------------
const PETALS = [[0, -6.4, 0], [-6, -2.2, 1], [6, -2.2, 1], [-3.6, 4.4, 2], [3.6, 4.4, 2]], VIOLETS = ['#b48cf0', '#8a56dc', '#6a35bd'];
const violet = () => painted('violet', 30, 30, (g) => { for (const [x, y, i] of PETALS) { g.save(); g.translate(x, y); g.rotate(Math.atan2(y, x) + Math.PI / 2); g.beginPath(); g.ellipse(0, 0, 5.2, 6.6, 0, 0, TAU); g.fillStyle = VIOLETS[i]; g.fill(); inked(g, 1.4); g.restore(); } for (const s of [-1, 0, 1]) line(g, '#3a1470', 1, s * 0.8, 1, s * 3.4, 7 - Math.abs(s)); g.beginPath(); g.arc(0, 0, 2.6, 0, TAU); g.fillStyle = '#ffd84a'; g.fill(); inked(g, 1); });
const stalk = () => painted('stalk', 30, 26, (g) => { g.beginPath(); g.moveTo(0, 13); g.quadraticCurveTo(-3, 2, 1, -13); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); g.strokeStyle = '#4f9a45'; g.lineWidth = 2; g.stroke(); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 12); g.bezierCurveTo(s * 3, 2, s * 14, 0, s * 13, 7); g.bezierCurveTo(s * 12, 12, s * 5, 13, 0, 12); g.closePath(); g.fillStyle = s < 0 ? '#3f8a3c' : '#5cab4e'; g.fill(); inked(g, 1.3); } });
const haze = () => tuft('violets', '222, 194, 250', '146, 104, 206');
const MANY = 12, SCENT = 4, FLOWERS = Array.from({ length: MANY }, (_, i) => ({ at: (i + 0.5) / MANY - 0.5 + 0.05 * (noise(i) - 0.5), back: noise(i + 3), k: 0.72 + 0.4 * noise(i + 8), late: 5 * noise(i + 1) }));
const THROWS = 9, WITHERS = 20; // ticks each is in the air for; before the end
function drawViolets(ctx, view, z, color, { from, calm }) {
  const age = BED.life - z.life, tick = calm ? 0 : age, k = view.scale, fade = part(z.life / WITHERS), open = smooth(part(age / 16)), way = Math.sign(z.x - from.x) || 1, hand = [z.x - way * (BED.x - 88), 100], c = worldToScreen(view, z.x, 0);
  ctx.save(); ctx.globalAlpha = 0.42 * open * fade; ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(c.sx, c.sy, (z.w / 2) * k, 7 * k, 0, 0, TAU); ctx.fill(); // whose they are, and how wide
  for (let i = 0; i < 7; i++) { ctx.globalAlpha = (0.46 + 0.12 * Math.sin(0.06 * tick + 2 * i)) * open * fade; putTuft(ctx, haze(), worldToScreen(view, z.x + ((i - 3) / 3) * (z.w / 2 - 14) + 6 * Math.sin(0.03 * tick + i), 12 + 20 * noise(i + 2) + 3 * Math.sin(0.05 * tick + i)), (23 + 8 * noise(i)) * (0.5 + 0.5 * open) * k, 0.01 * tick * (i % 2 ? 1 : -1) + i); }
  ctx.lineCap = 'round'; ctx.strokeStyle = '#ecd8ff'; ctx.lineWidth = 2 * k; for (let i = 0; i < SCENT; i++) { const u = calm ? 0.45 : ((age + 17 * i) % 68) / 68, x = z.x + (i - (SCENT - 1) / 2) * 34; ctx.globalAlpha = 0.75 * Math.sin(Math.PI * u) * open * fade; ctx.beginPath(); for (let j = 0; j <= 5; j++) { const p = worldToScreen(view, x + 6 * Math.sin(j * 1.3 + 5 * u), 24 + 62 * u + 7 * j); ctx.lineTo(p.sx, p.sy); } ctx.stroke(); } // one smells them from here
  for (const back of [true, false]) for (const [i, { at, back: far, k: size, late }] of FLOWERS.entries()) { // those that are farther from us first
    if ((far > 0.5) !== back) continue; const t = part((age - late) / THROWS), grown = smooth(part((age - late - THROWS) / 8)) * fade, x = z.x + at * (z.w - 16), floor = far * 7, high = floor + 22 * size * grown, sways = 0.12 * Math.sin(0.07 * tick + i); if (age < late) continue;
    const s = size * (0.55 + 0.45 * fade); if (grown > 0) { ctx.globalAlpha = 1; put(ctx, view, stalk(), x, floor + 12 * s * grown, s * grown, 0, i % 2 ? 1 : -1); }
    ctx.globalAlpha = Math.min(1, 2 * fade); put(ctx, view, violet(), hand[0] + (x - hand[0]) * t + 6 * sways * grown, hand[1] + (high - hand[1]) * t * t + 40 * t * (1 - t), s * 0.8, 5 * (1 - t) + sways);
  }
  ctx.restore();
}

// --- His hand on a head, and the floor ----------------------------------------------------------------------------------------------------------------------------
function drawPresses(ctx, view, one, m) {
  const { f } = one; if (f.lifted === undefined || f.lifted > 1) return; const [[x, y]] = palmsOf(one); ctx.save(); ctx.globalAlpha = 0.8; put(ctx, view, bright(), x, y + 6, 0.3 + 0.3 * f.lifted); put(ctx, view, flare(), x, y + 6, 0.3 + 0.35 * f.lifted); ctx.restore();
}
const RINGS = 22;
function drawFloored(ctx, view, it, t, { cast }) {
  it.x ??= cast.find(({ f }) => f.idx === it.idx)?.f.x; if (it.x === undefined) return; const u = t / RINGS, out = 1 - (1 - u) ** 3, k = view.scale, c = worldToScreen(view, it.x, 0); ctx.save(); ctx.lineCap = 'round';
  for (const [wide, color, late] of [[7, '#ffd66b', 0], [3, '#ffffff', 0.12]]) { const r = Math.max(0, out - late); ctx.globalAlpha = 1 - u; ctx.strokeStyle = color; ctx.lineWidth = wide * (1 - 0.7 * u) * k; ctx.beginPath(); ctx.ellipse(c.sx, c.sy, (30 + 84 * r) * k, (7 + 17 * r) * k, 0, 0, TAU); ctx.stroke(); }
  for (let i = 0; i < 6; i++) { const s = i < 3 ? -1 : 1; ctx.globalAlpha = 0.7 * (1 - u); putTuft(ctx, dust(), worldToScreen(view, it.x + s * (34 + 22 * (i % 3) + 44 * out), 6 + 10 * u), (9 + 12 * u) * k, i + u); } ctx.restore();
}

// --- The sole of his sandal, on who has had it --------------------------------------------------------------------------------------------------------------------
const sole = () => painted('sole', 34, 66, (g) => { // its toes are up
  const shape = () => { g.beginPath(); g.moveTo(-6, -29); g.bezierCurveTo(6, -34, 14, -26, 13, -12); g.bezierCurveTo(12, -2, 7, 4, 9, 16); g.bezierCurveTo(10, 28, -8, 32, -10, 18); g.bezierCurveTo(-10, 6, -14, -2, -13, -12); g.bezierCurveTo(-13, -20, -12, -26, -6, -29); g.closePath(); };
  shape(); g.fillStyle = 'rgba(236, 214, 168, 0.95)'; g.fill(); g.save(); shape(); g.clip(); for (let y = -30; y < 32; y += 6.4) { g.beginPath(); g.moveTo(-16, y); g.quadraticCurveTo(0, y + 5, 16, y - 1); g.strokeStyle = 'rgba(92, 62, 30, 0.85)'; g.lineWidth = 2.4; g.stroke(); } g.restore(); shape(); inked(g, 2.2);
});
const PRINT = { lasts: 54, fades: 14 };
function drawPrint(ctx, view, { idx, dir }, t, { cast }) {
  const one = cast.find(({ f }) => f.idx === idx); if (!one || one.gone) return; const { f, body, bones, size } = one, { x1, y1, x2, y2 } = boneOf(bones, 'torso'), a = Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2, slam = 1 + 0.5 * (1 - part(t / 4)) ** 2;
  ctx.save(); ctx.globalAlpha = part((PRINT.lasts - t) / PRINT.fades); put(ctx, view, sole(), f.x + body.facing * (x1 + 0.45 * (x2 - x1)), f.y + y1 + 0.45 * (y2 - y1), 0.62 * size * slam, -a * body.facing + 0.3 * dir, dir); ctx.restore();
}

// --- The cord of his habit -----------------------------------------------------------------------------------------------------------------------------------------
// Three knots at its end. It goes round over his head and then straight at him, round whom it winds itself.
const CORD = { parts: 14, turns: 1, lags: 1.1, out: 0.45, rises: 26, falls: 14, by: 'armB_l' }, KNOTS = [0.56, 0.78, 1], WINDS = { rounds: 3, after: 9 }; // of its length; how late its end is on its beginning, in radians; the part of the wind-up after which all of it is out; how much higher its end goes round; ticks
// Its points from the hand, ahead and up, in units.
export function cordOf(t, { startup, active, whips }) {
  const u = Math.min(1, t / startup), since = t - startup - active, out = [];
  for (let i = 0; i <= CORD.parts; i++) {
    const v = i / CORD.parts, a = CORD.turns * TAU * (1 - u ** 1.6) + CORD.lags * v * (1 - u ** 3), r = whips * v * smooth(Math.min(1, u / CORD.out)), hangs = since > 0 ? (Math.min(1, since / CORD.falls) ** 1.4 * Math.PI) / 2 : 0;
    out.push({ x: r * Math.cos(a) * Math.cos(hangs) , y: CORD.rises * v * (1 - u) + r * (0.24 * Math.sin(a) * (1 - u) + 0.06 * Math.sin(9 * v + t) * u * (1 - v)) - r * Math.sin(hangs) });
  }
  return out;
}
function rope(ctx, pts, k, color) { // on the canvas, in its units
  const way = () => { ctx.beginPath(); for (const [x, y] of pts) ctx.lineTo(x, y); }; ctx.lineCap = ctx.lineJoin = 'round'; way(); ctx.strokeStyle = INK; ctx.lineWidth = 6.4 * k; ctx.stroke(); ctx.strokeStyle = color; ctx.lineWidth = 3.8 * k; ctx.stroke();
  ctx.strokeStyle = 'rgba(70, 50, 26, 0.6)'; ctx.lineWidth = 1.1 * k; ctx.setLineDash([1.6 * k, 2.8 * k]); ctx.lineCap = 'butt'; ctx.stroke(); ctx.setLineDash([]);
}
function knots(ctx, pts, k, color) { ctx.fillStyle = color; ctx.strokeStyle = INK; ctx.lineWidth = 1.7 * k; for (const [x, y] of pts) { ctx.beginPath(); ctx.arc(x, y, 5.4 * k, 0, TAU); ctx.fill(); ctx.stroke(); } }
const cordColor = HIM.skin.accent;
function drawCord(ctx, view, { f, body, bones }, m) {
  const t = f.actionTick, since = t - m.startup, late = since - m.active; if (late >= CORD.falls || (f.moveConnect === 'hit' && since >= 0 && late < WINDS.after)) return;
  const hand = boneOf(bones, CORD.by), k = view.scale, pts = cordOf(t, m).map(({ x, y }) => { const c = worldToScreen(view, f.x + body.facing * (hand.x2 + x), Math.max(3, f.y + hand.y2 + y)); return [c.sx, c.sy]; });
  ctx.save(); ctx.globalAlpha = part((CORD.falls - late) / 5); rope(ctx, pts, k, cordColor); knots(ctx, KNOTS.map((v) => pts[Math.round(v * CORD.parts)]), k, cordColor); ctx.restore();
}
function drawWound(ctx, view, { idx, by, lasts }, t, { cast }) {
  const [one, him] = [idx, by].map((i) => cast.find(({ f }) => f.idx === i)); if (!one || !him || one.gone || him.gone) return;
  const { f, body, bones, size } = one, hand = boneOf(him.bones, CORD.by), from = [him.f.x + him.body.facing * hand.x2, him.f.y + hand.y2], { x1, y1, x2, y2 } = boneOf(bones, 'torso'), half = 0.42 * one.char.stats.w, way = Math.sign(f.x - him.f.x) || 1, k = view.scale;
  const on = (v) => [f.x + body.facing * (x1 + v * (x2 - x1)), f.y + y1 + v * (y2 - y1)], loose = part((t - lasts + WINDS.after) / WINDS.after), rounds = Math.min(WINDS.rounds, 1 + t / 2) * (1 - loose), S = (x, y) => { const c = worldToScreen(view, x, y); return [c.sx, c.sy]; };
  ctx.save(); let end = null; for (let i = 0; i < rounds; i++) { // of each round the half that is before him
    const [x, y] = on(0.72 - 0.19 * i), much = Math.min(1, rounds - i), pts = []; for (let j = 0; j <= 10; j++) { const a = (Math.PI * j * much) / 10; pts.push(S(x - way * half * Math.cos(a), y - 7 * size * Math.sin(a) - 3 * size * (j / 10))); } rope(ctx, pts, k, cordColor); end = pts.at(-1);
  }
  const [nx, ny] = on(0.72), slack = 26 * loose; if (rounds > 0) { const a = S(...from), b = S(nx - way * half, ny), pts = []; for (let j = 0; j <= 8; j++) { const v = j / 8; pts.push([a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v + 4 * slack * v * (1 - v) * k]); } rope(ctx, pts, k, cordColor); }
  if (end) knots(ctx, [0, 1, 2].map((i) => [end[0] + way * (2 + 3 * i) * k, end[1] + 11 * i * k]), k, cordColor); ctx.restore();
}

Object.assign(LOOK, { stimmate: drawRay });
Object.assign(LIES, { viole: { over: true, draw: drawViolets } });
const BESIDE = { stimmate: drawGathers, miracolo: drawMiracle, levitazione: drawRises, H: drawCord, throw: drawPresses };
export default {
  paints() { for (const make of [bright, flare, pale, golden, ghostly, beam, faint, flood, violet, stalk, haze, sole, dust]) make(); tuft('steam', '226, 231, 240', '158, 170, 194'); },
  over(ctx, view, state, one, calm) {
    const { f } = one, other = state.bodies.find((b) => b.owner === f.idx); if (f.plain) return; drawPalms(ctx, view, state.fighters[f.idx], one, state.tick, calm); if (f.action === 'attack') BESIDE[f.moveId]?.(ctx, view, one, getMove(f), { calm, state });
    if (other) drawComes(ctx, view, other, other.tick);
  },
  leaves(e, state, form) {
    if (e.type === 'body') return { x: state.fighters[e.idx].x, lasts: COMES, draw: drawComes }; if (e.type !== 'hit') return null;
    if (e.move === 'stimmate') return form === 'weak' ? { x: e.x, y: e.y, lasts: FIZZLES, draw: drawFizzle } : { x: e.x, y: e.y, lasts: BURSTS, draw: drawBurst };
    if (e.move === 'throw') return { idx: e.defender, lasts: RINGS, draw: drawFloored }; if (e.blocked) return null;
    if (e.move === 'K2') return { idx: e.defender, dir: Math.sign(state.fighters[e.defender].x - state.fighters[e.attacker].x) || 1, lasts: PRINT.lasts, draw: drawPrint };
    return e.move === 'H' ? { idx: e.defender, by: e.attacker, lasts: LASH.hitstop + LASH.active + WINDS.after, draw: drawWound } : null;
  },
  ends(p, state) {
    if (p.facing) return { x: p.x, lasts: COMES, draw: drawComes }; // he goes
    if (p.move !== 'stimmate') return null; return p.form === 'weak' ? { x: p.x, y: p.y + p.h / 2, lasts: FIZZLES, draw: drawFizzle } : { x: p.x, y: p.y + p.h / 2, size: 0.6, lasts: BURSTS, draw: drawBurst };
  },
};
