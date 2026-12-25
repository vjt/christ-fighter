import { getChar } from '../../data/roster.js';
import { getMove } from '../../sim/moves.js';
import { colorOf } from '../palette.js';
import { canvas, GRIP, LIES, LOOK, picture, putTuft, shades, SPLINTERS, splinters, tool, TOOLS, tuft } from '../props.js';
import { HELD } from '../tools.js';
import { rounded, worldToScreen } from '../view.js';

const INK = '#1c120a', PX = 4; // pixels to a unit of the pictures that are made here
const inked = (g, wide) => { g.strokeStyle = INK; g.lineWidth = wide; g.lineJoin = 'round'; g.stroke(); };
// A picture of `w` by `h` units with (0, 0) in its middle.
const painted = (name, w, h, paint) => picture(name, () => Object.assign(canvas(w * PX, h * PX, (g) => { g.scale(PX, PX); g.translate(w / 2, h / 2); g.lineCap = g.lineJoin = 'round'; paint(g); }), { units: [w, h] }));

// Mario: the clog, in the hand, on a head and in the air; the washing machine, over his head, in the air, on the floor and in pieces; the belly in which things sink; the hug; and how he sits down on somebody.

// --- The clog --------------------------------------------------------------------------------------------------------------------------------
// The wooden one that every mother had: a thick sole with the shape of the foot, a strap over it, open before and behind. In his hand it is as the painted foot has it; in flight, where it comes near, it has its buckle too.
const { wood: PALE, strap: HIDE } = getChar('mario').skin.clog, INSIDE = '#3a1d10', BUCKLE = '#d5dade', LONG = 40.3, MIDDLE = [20, 5], HEEL = [5.5, 2.4]; // units of his body: how long it is, its middle, and where the fist has it, from the end of the heel and from the floor. All of it is measured on the model in 3D (docs/model.md)
const ACROSS = [[0, 'rgba(255, 250, 232, 0.4)'], [0.4, 'rgba(255, 250, 232, 0)'], [0.6, 'rgba(70, 34, 8, 0)'], [1, 'rgba(70, 34, 8, 0.35)']], GRAIN = 'rgba(122, 70, 26, 0.5)';
const along = (g, points) => { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const filled = (g, color, y0, y1, points) => { along(g, points); for (const paint of [color, shades(g, 0, y0, 0, y1, ACROSS)]) { g.fillStyle = paint; g.fill(); } inked(g, 0.9); };
const buckle = (g, x, y) => { for (const [color, wide] of [[INK, 1.9], [BUCKLE, 1]]) { g.strokeStyle = color; g.lineWidth = wide; g.strokeRect(x - 2.5, y - 2.2, 5, 4.4); } };
function clog(g) { // from its side, held at the heel, the sole down
  g.scale(1, -1); g.translate(-HEEL[0], -HEEL[1]); g.lineJoin = g.lineCap = 'round';
  along(g, [[20.4, 4.7], [21, 16.9], [28.9, 13], [29.4, 4.7]]); g.fillStyle = INSIDE; g.fill(); inked(g, 0.9); // what one sees in it, before
  filled(g, PALE, 5, 0, [[0.2, 4.7], [LONG, 4.7], [LONG - 0.2, 0.9], [35, 0], [18.6, 0], [11.7, 1.6], [6, 0], [0.4, 0]]);
  g.strokeStyle = GRAIN; g.lineWidth = 0.6; for (const [x1, y1, x2, y2] of [[0.8, 3.4, 19, 3.2], [1, 1.6, 9, 2], [30, 3.3, 39.6, 3.4], [30, 1.6, 38.6, 1.8]]) { g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo((x1 + x2) / 2, y1 - 0.6, x2, y2); g.stroke(); }
  filled(g, HIDE, 17, 1.7, [[19.9, 1.7], [20.2, 9], [21, 16.9], [28.9, 13], [27.9, 10.4], [27.6, 1.7]]);
}
// From above and from below, for when it flies: its middle at (0, 0).
const SOLE = [[0, -1.8], [0.5, -3.4], [2.4, -5.4], [6.2, -7.2], [21.6, -8.2], [29.4, -8.4], [34.7, -7.4], [39.9, -4.6], [40.2, -2.4], [39.3, 0.3], [37.2, 3.9], [33.2, 8.2], [27.7, 9.2], [19.9, 8.3], [11.3, 6.4], [5.1, 4.4], [1.8, 1.9], [0.2, -0.2]].map(([x, y]) => [x - MIDDLE[0], y]);
const grain = (g) => { g.save(); along(g, SOLE); g.clip(); g.strokeStyle = GRAIN; g.lineWidth = 0.7; for (const y of [-6, -3.6, -1.2, 1.2, 3.6, 6]) { g.beginPath(); g.moveTo(-22, y * 0.8); g.bezierCurveTo(-8, y * 0.6 + 1, 4, y * 1.3 - 1, 22, y); g.stroke(); } g.restore(); };
const under = () => painted('clog under', 42, 22, (g) => {
  filled(g, PALE, -9, 9, SOLE); g.save(); along(g, SOLE); g.clip(); g.fillStyle = 'rgba(70, 42, 12, 0.5)'; g.fillRect(-22, -12, 11.7, 24); g.fillRect(-1.5, -12, 17.5, 24); g.restore(); grain(g); along(g, SOLE); inked(g, 0.9); // between the heel and the ball, and at the toes, it does not touch the floor
});
const above = () => painted('clog above', 42, 22, (g) => {
  filled(g, PALE, -9, 9, SOLE); grain(g); along(g, SOLE); inked(g, 0.9); filled(g, HIDE, -9, 10, [[1.6, -8.8], [9.4, -9], [7.7, 9.9], [0, 9]]); buckle(g, 4, 6);
});
Object.assign(TOOLS, { clog: { box: [-HEEL[0] - 1, HEEL[1] - 18, LONG + 2, 19], paint: clog } });
HELD.push('clog');
Object.assign(GRIP, { swat: -63, slings: -30 });
const SPIN = 0.5, ROLL = 0.29, TALL = getChar('mario').stats.h / 200; // radians a tick, end over end and about its length; his size
// `roll`: its side, its sole, the other side, and from above.
function putClog(ctx, view, x, y, dir, a, roll = 0) {
  const c = worldToScreen(view, x, y), s = view.scale * TALL, side = Math.abs(Math.cos(roll)), flat = Math.abs(Math.sin(roll)); ctx.save(); ctx.translate(c.sx, c.sy); ctx.scale(dir * s, s); ctx.rotate(a); ctx.scale(1, Math.max(side, flat));
  if (side >= flat) { ctx.scale(1, Math.sign(Math.cos(roll))); const { box: [bx, by, w, h] } = TOOLS.clog; ctx.drawImage(tool('clog'), bx + HEEL[0] - MIDDLE[0], by + MIDDLE[1] - HEEL[1], w, h); buckle(ctx, 23.9 - MIDDLE[0], MIDDLE[1] - 10.2); } else { const img = Math.sin(roll) > 0 ? under() : above(), [w, h] = img.units; ctx.drawImage(img, -w / 2, -h / 2, w, h); }
  ctx.restore();
}
// What becomes of it when it has hit: it drops, and rocks on its sole.
function drawDropped(ctx, view, { x, y, dir, chips }, t) {
  const falls = (3.2 + Math.sqrt(3.2 ** 2 + 1.2 * y)) / 0.6, a = Math.min(t, falls), lies = t - falls; ctx.save(); ctx.globalAlpha = Math.min(1, (DROPPED - t) / 8); putClog(ctx, view, x - dir * 1.6 * a, y + 3.2 * a - 0.3 * a * a + MIDDLE[1] * TALL, dir, lies < 0 ? 0.34 * lies : 0.16 * Math.sin(0.9 * lies) * Math.max(0, 1 - lies / 12)); ctx.restore(); if (chips) drawChips(ctx, view, { x, y, dir }, t);
}
const drawChips = (ctx, view, it, t) => { if (t < SPLINTERS) splinters(ctx, view, { ...it, color: PALE }, t + 1); };
const DROPPED = 44, CLOG = getChar('mario').moves.ciabatta.projectile;

// --- The washing machine --------------------------------------------------------------------------------------------------------------------------
const BOX = { w: 70, h: 80, r: 23, door: [35, 47], room: 5, px: 3 }; // units, as its box; its window, and where that is; room round it in the picture; pixels a unit
const ENAMEL = [[0, '#fbf6ea'], [0.6, '#ded4c1'], [1, '#a2978a']], CHROME = [[0, '#ffffff'], [0.4, '#a9b6bf'], [0.7, '#eef3f6'], [1, '#6c7a85']];
const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); };
const washer = (color) => picture(`washer ${color}`, () => canvas((BOX.w + 2 * BOX.room) * BOX.px, (BOX.h + 2 * BOX.room) * BOX.px, (g) => {
  g.scale(BOX.px, BOX.px); g.translate(BOX.room, BOX.room); const [dx, dy] = BOX.door, outline = (w) => { g.strokeStyle = '#1c2228'; g.lineWidth = w; g.stroke(); };
  g.fillStyle = '#262c32'; for (const x of [7, 55]) g.fillRect(x, 76, 8, 4); // its feet
  rounded(g, 1, 1, 68, 76, 5); g.fillStyle = shades(g, 0, 0, 70, 80, ENAMEL); g.fill(); outline(2.2);
  g.fillStyle = 'rgba(92, 76, 56, 0.24)'; g.fillRect(61, 3, 6.5, 72); // the side that is away from the light
  g.fillStyle = color; g.fillRect(2, 17, 66, 2.6); g.strokeStyle = 'rgba(28, 34, 40, 0.5)'; g.lineWidth = 0.7; g.strokeRect(2, 17, 66, 2.6); // whose it is
  rounded(g, 5, 5, 22, 9, 1.5); g.fillStyle = '#f7fafb'; g.fill(); outline(0.8); g.fillStyle = '#9fb0bb'; g.fillRect(11, 10.6, 10, 1.6); // the drawer of the soap
  disc(g, 57, 9.4, 5); g.fillStyle = shades(g, 52, 4, 62, 15, CHROME); g.fill(); outline(0.9); g.strokeStyle = '#d3261a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(57, 9.4); g.lineTo(60, 6); g.stroke(); for (const [x, c] of [[36, '#39b54a'], [44, '#d3261a']]) { disc(g, x, 9.6, 2.3); g.fillStyle = c; g.fill(); outline(0.6); }
  disc(g, dx, dy, BOX.r); g.fillStyle = shades(g, dx - 18, dy - 18, dx + 18, dy + 18, CHROME); g.fill(); outline(1.6); disc(g, dx, dy, BOX.r - 4.4); g.fillStyle = '#171d22'; g.fill();
  rounded(g, dx - BOX.r - 2, dy - 5, 6, 10, 2); g.fillStyle = shades(g, 0, dy - 5, 0, dy + 5, CHROME); g.fill(); outline(0.8); // the handle
}));
const WASH = 17.6; // half of what one sees in the window
const laundry = () => picture('laundry', () => canvas(108, 108, (g) => {
  g.scale(3, 3); g.translate(18, 18); disc(g, 0, 0, WASH); g.save(); g.clip(); g.fillStyle = shades(g, 0, -18, 0, 18, [[0, '#7cc4ee'], [1, '#1d5f94']]); g.fillRect(-18, -18, 36, 36);
  for (const [c, a, r, s] of [['#e23a2c', 0.2, 9, 8.4], ['#fff8e6', 1.9, 9.5, 7.6], ['#f2b632', 3.3, 10, 6.6], ['#7a4fb0', 4.6, 9.6, 7]]) { g.save(); g.rotate(a); g.fillStyle = c; g.beginPath(); g.ellipse(r, 0, s * 0.62, s, 0.5, 0, 2 * Math.PI); g.fill(); g.strokeStyle = 'rgba(20, 20, 40, 0.45)'; g.lineWidth = 0.9; g.stroke(); g.beginPath(); g.arc(r - 1, -1, s * 0.4, 0.4, 2.6); g.stroke(); g.restore(); }
  g.strokeStyle = 'rgba(255, 255, 255, 0.75)'; g.lineWidth = 1.6; g.lineCap = 'round'; for (const a of [0.9, 2.7, 4.1, 5.6]) { g.beginPath(); g.arc(0, 0, 15, a, a + 0.55); g.stroke(); } g.restore();
}));
const foam = () => tuft('foam', '255, 255, 255', '196, 226, 246');
// Standing at (x, y), leaning by `lean` about the corner it leans on; `turn`: of what is in it; `flat`: how much it is pressed down.
function drawWasher(ctx, view, { x, y, color, lean = 0, turn = 0, flat = 0, grown = 1 }) {
  const at = worldToScreen(view, x, y), k = view.scale * grown, { w, h, room, door: [dx, dy] } = BOX; ctx.save(); ctx.translate(at.sx, at.sy); ctx.scale(k * (1 + 0.5 * flat), k * (1 - flat)); ctx.translate(0, -h / 2); ctx.rotate(lean); ctx.translate(-w / 2, -h / 2);
  ctx.drawImage(washer(color), -room, -room, w + 2 * room, h + 2 * room); ctx.translate(dx, dy); ctx.rotate(turn); ctx.drawImage(laundry(), -18, -18, 36, 36); ctx.rotate(-turn);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, 14, 3.5, 4.5); ctx.stroke(); ctx.restore(); // the light on the glass
}
const shadow = (ctx, view, x, half, much) => { const c = worldToScreen(view, x, 0), k = view.scale; ctx.save(); ctx.globalAlpha = 0.45 * much; ctx.fillStyle = '#0c0602'; ctx.beginPath(); ctx.ellipse(c.sx, c.sy, half * k, 7 * k, 0, 0, 2 * Math.PI); ctx.fill(); ctx.restore(); };
const LEAN = 0.32, FLIES = 27; // radians: its front is up as it leaves him, and down where it comes down, after so many ticks
const leaning = (age) => LEAN * (2 * Math.min(1, age / FLIES) - 1);
function drawFlying(ctx, view, p, color) {
  const age = getChar('mario').moves[p.move].projectile.life - p.life; shadow(ctx, view, p.x, 38 - 0.08 * p.y, 1 - p.y / 260); drawWasher(ctx, view, { x: p.x, y: p.y, color, lean: Math.sign(p.vx) * leaning(age), turn: -0.2 * p.life });
}
// The one that he throws, and in the super the next one, as soon as the last has gone. It stands behind him, he grasps it by the upper corner and heaves it up behind his back; then it goes over his head, and to where the thing itself will be when he lets go of
// it, first ahead, then down. So it is never before his face. Where its foot is, from him, and how far it leans; `t`: how much of its time he has had it, 0 to 1.
const VIA = 0.65, GRASPS = VIA / 2, STANDS = -87; // of that time, as in poses.js: he has it over his head; his hands are on it. Where it stands
export function carried(bones, m, tick) {
  const { shots = [{ at: 0 }], x: ahead, y: high } = m.projectile, i = shots.findIndex(({ at }) => tick < m.startup + at); if (i < 0) return null;
  const from = i ? m.startup + shots[i - 1].at : 0, t = (tick - from) / (m.startup + shots[i].at - from), u = Math.min(1, (t - GRASPS) / (VIA - GRASPS)); if (u <= 0) return { x: STANDS, y: 0, lean: 0, t };
  const [a, b] = ['armF_l', 'armB_l'].map((id) => bones.find((s) => s.id === id)), up = u * u * (3 - 2 * u), w = Math.max(0, (t - VIA) / (1 - VIA)), on = (p, q) => ((1 - w) * p + (1 + w) * q) / 2; // on both his hands, and then on the far one, that throws it
  const by = a.x2 - BOX.w / 2, x = by + up ** 3 * (on(a.x2, b.x2) - by), y = Math.max(0, up * (on(a.y2, b.y2) - 4) + (1 - up) * (a.y2 - BOX.h));
  return { x: x + (ahead - x) * w, y: y + (high - y) * w ** 4, lean: 0.5 * Math.sin(Math.PI * up) + LEAN * w * w, t };
}
function drawNext(ctx, view, { f, body, bones }, m, { color }) {
  const it = carried(bones, m, f.actionTick), way = body.facing; if (it) drawWasher(ctx, view, { x: f.x + way * it.x, y: f.y + it.y, color, lean: -way * it.lean, turn: 4 * it.t, grown: Math.min(1, 0.35 + 3 * it.t) });
}
// On the floor. In its last ticks it shakes, and the foam comes out.
const LANDS = 9, ENDS = 30, FOAM = [[-30, 6, 1], [28, 5, 0.9], [-12, 24, 0.8], [14, 28, 0.7], [0, 5, 1.1], [-38, 20, 0.7], [37, 18, 0.7], [4, 82, 0.6]];
function drawLying(ctx, view, z, color, { calm }) {
  const age = getChar('mario').moves[z.move].hazard.life - z.life, near = Math.max(0, 1 - z.life / ENDS), much = calm ? 0 : near, k = view.scale, thud = Math.min(1, age / LANDS), c = worldToScreen(view, z.x, 0);
  shadow(ctx, view, z.x, 42, 1); ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = color; ctx.lineWidth = 2.4 * k; ctx.beginPath(); ctx.ellipse(c.sx, c.sy, 45 * k, 8 * k, 0, 0, 2 * Math.PI); ctx.stroke(); ctx.restore();
  drawWasher(ctx, view, { x: z.x + 4 * much * Math.sin(2.9 * z.life), y: 0, color, lean: 0.08 * much * Math.sin(2.3 * z.life), turn: calm ? 0 : -(0.12 * age + 12 * near ** 2), flat: 0.16 * Math.sin(Math.PI * thud) * (1 - thud) });
  if (age < 16) { ctx.save(); ctx.globalAlpha = 0.8 * (1 - age / 16); for (const s of [-1, 1]) putTuft(ctx, tuft('dust', '206, 182, 146', '150, 122, 88'), worldToScreen(view, z.x + s * (34 + 2.2 * age), 8), (12 + age) * k, s * age * 0.1); ctx.restore(); }
  if (near) { ctx.save(); ctx.globalAlpha = Math.min(1, 2 * near); for (const [i, [x, y, r]] of FOAM.entries()) putTuft(ctx, foam(), worldToScreen(view, z.x + x * (1 + 0.2 * near), y), r * (6 + 20 * near) * k, i + (calm ? 0 : 0.05 * z.life)); ctx.restore(); }
}
// In pieces: two sides of it, the window that rolls away, the washing and the foam.
const PIECES = { lasts: 48, fades: 12 }, G = 0.55;
const side = (i) => picture(`side ${i}`, () => canvas(150, 120, (g) => {
  g.scale(3, 3); g.beginPath(); for (const [x, y] of i ? [[2, 4], [40, 2], [47, 12], [38, 20], [44, 32], [24, 37], [4, 30]] : [[3, 8], [22, 2], [46, 6], [42, 22], [47, 34], [18, 38], [12, 26], [2, 24]]) g.lineTo(x, y); g.closePath(); g.fillStyle = shades(g, 0, 0, 50, 40, ENAMEL); g.fill(); g.strokeStyle = '#1c2228'; g.lineWidth = 1.8; g.stroke(); g.lineWidth = 2; g.lineCap = 'round';
  if (i) { g.beginPath(); for (const x of [12, 18, 24, 30]) { g.moveTo(x, 11); g.lineTo(x + 2, 25); } g.stroke(); return; } // the back of it, and the front with its knob
  g.fillStyle = '#9fb0bb'; g.fillRect(6, 16, 36, 3); disc(g, 32, 11, 5); g.fillStyle = shades(g, 27, 6, 37, 16, CHROME); g.fill(); g.lineWidth = 1; g.stroke(); disc(g, 16, 11, 2.6); g.fillStyle = '#39b54a'; g.fill(); g.beginPath(); g.arc(28, 40, 15, 3.5, 5.9); g.lineWidth = 3; g.stroke();
}));
const ring = () => picture('ring', () => canvas(144, 144, (g) => { g.scale(3, 3); disc(g, 24, 24, 20.5); g.lineWidth = 7; g.strokeStyle = '#1c2228'; g.stroke(); g.lineWidth = 4.6; g.strokeStyle = shades(g, 6, 6, 42, 42, CHROME); g.stroke(); disc(g, 24, 24, 16); g.fillStyle = 'rgba(140, 204, 240, 0.4)'; g.fill(); }));
const RAGS = [['#e23a2c', [[0, 0], [9, 0], [9, 15], [20, 21], [17, 28], [0, 20]]], ['#fff8e6', [[4, 0], [8, 5], [16, 5], [20, 0], [24, 9], [20, 11], [20, 27], [4, 27], [4, 11], [0, 9]]], ['#7a4fb0', [[0, 0], [24, 0], [22, 14], [14, 16], [12, 9], [10, 16], [2, 14]]]]; // a sock, a vest, and what one wears under one's trousers
const rag = (i) => picture(`rag ${i}`, () => canvas(90, 100, (g) => { g.scale(3, 3); g.translate(3, 3); g.beginPath(); for (const [x, y] of RAGS[i][1]) g.lineTo(x, y); g.closePath(); g.fillStyle = RAGS[i][0]; g.fill(); g.strokeStyle = '#1c120a'; g.lineWidth = 1.4; g.lineJoin = 'round'; g.stroke(); }));
const FLY = [[() => side(0), 50, 40, -2.6, 6, 0.12], [() => side(1), 50, 40, 2.4, 6.6, -0.14], [() => rag(0), 30, 33, -1.2, 9.6, 0.2], [() => rag(1), 30, 33, 1.3, 10.4, -0.16], [() => rag(2), 30, 33, 0.3, 8.4, 0.24]]; // the picture, its size, how fast it goes ahead and up, and turns
const SUDS = [[-26, 14, 24], [24, 12, 26], [0, 34, 28], [-10, 8, 20], [12, 50, 18]];
const until = (y, up) => (up + Math.sqrt(up * up + 2 * G * y)) / G; // ticks until it is on the floor
function drawWreck(ctx, view, { x, y, dir }, t, { calm }) {
  const k = view.scale, put = (img, px, py, w, h, turn) => { const c = worldToScreen(view, px, py); ctx.save(); ctx.translate(c.sx, c.sy); ctx.rotate(turn); ctx.drawImage(img, (-w / 2) * k, (-h / 2) * k, w * k, h * k); ctx.restore(); };
  ctx.save(); const fade = Math.min(1, (PIECES.lasts - t) / PIECES.fades); ctx.globalAlpha = fade * Math.max(0, 1 - t / 34);
  for (const [i, [sx, sy, r]] of SUDS.entries()) putTuft(ctx, foam(), worldToScreen(view, x + sx * (1 + 0.05 * t), Math.max(6, y + sy - 0.4 * t)), r * (1 + 0.045 * t) * k, i + 0.02 * t);
  ctx.globalAlpha = fade;
  for (const [img, w, h, ahead, up, turns] of calm ? FLY.slice(0, 2) : FLY) { const end = until(y + 26, up), a = Math.min(t, end); put(img(), x + dir * ahead * a, Math.max(h * 0.3, y + 30 + up * a - (G * a * a) / 2), w, h, turns * a); }
  const rolls = 3.4 * t - 0.03 * t * t; if (!calm) put(ring(), x + dir * (10 + rolls), Math.max(23, y + 40 - 0.4 * t * t), 48, 48, (dir * rolls) / 22); ctx.restore();
}

// --- The belly: what is thrown at it sinks in, and falls flat at his feet -------------------------------------------------------------------------------
const SUNK = { lasts: 48, fades: 10, sinks: 6, ripples: 26, falls: 0.5, back: 1.4 }; // ticks: in all, to go, down to the belly from where it struck him, and until the last ring is gone; units a tick for each tick, and away from him
const BELLY = { along: 0.14, before: 18 }; // from his hips to his neck, and units before them
const bellyOf = ({ f, body, bones, size }) => { const { x1, y1, x2, y2 } = bones.find((b) => b.id === 'torso'); return { x: f.x + body.facing * (x1 + BELLY.along * (x2 - x1) + BELLY.before * size), y: f.y + y1 + BELLY.along * (y2 - y1) }; };
function drawSunk(ctx, view, it, t, { cast }) {
  const him = cast.find(({ f }) => f.idx === it.idx), { p, color, x, y, dir } = it, { sinks } = SUNK; if (him) it.belly ??= bellyOf(him); // where it was when he was struck: he may walk away from what falls
  const to = { x: (it.belly?.x ?? x) + dir * p.w * 0.3, y: (it.belly?.y ?? y) - p.h / 2 }, u = Math.min(1, t / sinks) ** 2, since = Math.max(0, t - sinks), end = Math.sqrt((2 * to.y) / SUNK.falls), a = Math.min(since, end), flat = Math.min(1, Math.max(0, since - end) / 4);
  const at = { x: x + (to.x - x) * u + dir * SUNK.back * a, y: Math.max(0, y + (to.y - y) * u - (SUNK.falls * a * a) / 2) }, foot = worldToScreen(view, at.x, at.y);
  ctx.save(); ctx.globalAlpha = Math.min(1, (SUNK.lasts - t) / SUNK.fades); ctx.translate(foot.sx, foot.sy); ctx.scale(1 + 0.25 * flat, 1 - 0.65 * flat); ctx.translate(-foot.sx, -foot.sy); LOOK[p.move](ctx, view, { ...p, ...at }, color); ctx.restore();
  if (t < sinks || t >= SUNK.ripples || !him || him.gone) return;
  const now = bellyOf(him), c = worldToScreen(view, now.x, now.y), k = view.scale * him.size; ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = '#fff3cf';
  for (const late of [0, 5, 10]) { const w = (t - sinks - late) / (SUNK.ripples - sinks - late); if (w < 0) continue; ctx.globalAlpha = 0.9 * (1 - w); ctx.lineWidth = (3.4 - 2 * w) * k; ctx.beginPath(); ctx.ellipse(c.sx, c.sy, (5 + 26 * w) * k, (6 + 30 * w) * k, 0, 0, 2 * Math.PI); ctx.stroke(); } // the rings in the water
  ctx.restore();
}

// --- The hug --------------------------------------------------------------------------------------------------------------------------------------
const heart = () => picture('heart', () => canvas(72, 72, (g) => { g.scale(3, 3); g.beginPath(); g.moveTo(12, 21); g.bezierCurveTo(-4, 9, 4, -1, 12, 6.5); g.bezierCurveTo(20, -1, 28, 9, 12, 21); g.fillStyle = shades(g, 0, 2, 0, 21, [[0, '#ff7a86'], [1, '#c3152c']]); g.fill(); g.strokeStyle = '#fffdf2'; g.lineWidth = 1.6; g.stroke(); }));
const HEARTS = { many: 6, every: 4, lasts: 46 };
function drawHearts(ctx, view, { x, y, dir }, t) { // squeezed out of him, one after the other
  for (let i = 0; i < HEARTS.many; i++) { const a = t - HEARTS.every * i; if (a < 0) continue; const far = (i % 2 ? 1 : -1) * dir, c = worldToScreen(view, x + far * (14 + 1.1 * a + 5 * Math.sin(0.3 * a + i)), y + 34 + 2.6 * a), r = (9 + 3 * (i % 3)) * Math.min(1, 0.4 + a / 6) * view.scale; ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, (24 - a) / 8)); ctx.translate(c.sx, c.sy); ctx.rotate(0.3 * Math.sin(0.25 * a + i)); ctx.drawImage(heart(), -r, -r, 2 * r, 2 * r); ctx.restore(); }
}

// --- Down on his seat ------------------------------------------------------------------------------------------------------------------------------
function drawSeat(ctx, view, { f }, m, { calm }) {
  const k = view.scale, c = worldToScreen(view, f.x, 0); if (f.y > 0) { if (f.vy < -4 && !calm) { ctx.save(); ctx.strokeStyle = 'rgba(255, 243, 207, 0.65)'; ctx.lineWidth = 3 * k; ctx.lineCap = 'round'; ctx.beginPath(); for (const [x, up, long] of [[-36, 150, 44], [-12, 196, 56], [16, 200, 50], [40, 160, 40]]) { const a = worldToScreen(view, f.x + x, f.y + up); ctx.moveTo(a.sx, a.sy); ctx.lineTo(a.sx, a.sy - long * k); } ctx.stroke(); ctx.restore(); } return; }
  if (f.actionTick < m.startup) return;
  const t = m.landRecovery - f.stun, fade = 1 - t / m.landRecovery; ctx.save(); ctx.globalAlpha = fade; ctx.strokeStyle = '#1a0d04'; ctx.lineWidth = 2.6 * k; ctx.lineJoin = 'round'; ctx.beginPath(); // the floor gives way under him
  for (const [x1, x2, x3, y] of [[-30, -58, -92, 5], [-24, -44, -70, -7], [30, 56, 90, -5], [24, 48, 74, 7]]) { ctx.moveTo(c.sx + x1 * k, c.sy + y * 0.4 * k); ctx.lineTo(c.sx + x2 * k, c.sy - y * 0.5 * k); ctx.lineTo(c.sx + x3 * k, c.sy + y * k); } ctx.stroke();
  for (const s of [-1, 1]) for (const i of [0, 1]) putTuft(ctx, tuft('dust', '206, 182, 146', '150, 122, 88'), worldToScreen(view, f.x + s * (38 + 26 * i + 3.4 * t * fade), 10 + 9 * i), (17 + 0.9 * t) * k, s * 0.08 * t + i); ctx.restore();
}

Object.assign(LOOK, {
  ciabatta: (ctx, view, p) => { const age = CLOG.life - p.life; putClog(ctx, view, p.x, p.y + p.h / 2, Math.sign(p.vx), SPIN * age, ROLL * age); },
  lavatrice: drawFlying, adessoBasta: drawFlying,
});
LIES.lavatrice = { over: true, draw: drawLying };
const BESIDE = { lavatrice: drawNext, adessoBasta: drawNext, sederata: drawSeat }, WASHERS = new Set(['lavatrice', 'adessoBasta']);
const wreck = (x, y, dir) => ({ x, y: Math.max(0, y), dir, lasts: PIECES.lasts, draw: drawWreck });
export default {
  paints(color) { under(); above(); washer(color); laundry(); foam(); heart(); ring(); tuft('dust', '206, 182, 146', '150, 122, 88'); for (const i of [0, 1]) side(i); for (const i of RAGS.keys()) rag(i); },
  leaves(e, state, form, calm) {
    if (e.type !== 'hit') return null; const dir = state.fighters[e.attacker].facing;
    if (WASHERS.has(e.move)) return wreck(e.x, e.y - 40, dir);
    if (e.move === 'ciabatta') return { x: e.x, y: e.y, dir, lasts: DROPPED, chips: !calm, draw: drawDropped };
    if (e.move === 'H') return calm ? null : { x: e.x, y: e.y, dir, lasts: SPLINTERS, draw: drawChips };
    return e.move === 'abbraccio' && !calm ? { x: e.x, y: e.y, dir, lasts: HEARTS.lasts, draw: drawHearts } : null;
  },
  // A washing machine that comes to its end breaks, on the floor or in the air; but the one that lands stays there.
  ends: (p, state) => (WASHERS.has(p.move) && !state.hazards.some((z) => z.owner === p.owner && z.move === p.move) ? wreck(p.x, p.y, Math.sign(p.vx ?? 0) || state.fighters[p.owner].facing) : null),
  takes: (e, p, color) => (e.armored && p ? { p: { ...p }, color, idx: e.defender, x: p.x, y: p.y, dir: -Math.sign(p.vx), lasts: SUNK.lasts, draw: drawSunk } : null),
  over(ctx, view, state, one, calm) { const { f } = one; if (f.action === 'attack' && !f.plain) BESIDE[f.moveId]?.(ctx, view, one, getMove(f), { calm, color: colorOf(state, f.idx) }); },
};
