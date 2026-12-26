import { getChar } from '../../data/roster.js';
import { getMove } from '../../sim/moves.js';
import { colorOf } from '../palette.js';
import { isHere, loadPicture } from '../picture.js';
import { canvas, GRIP, LIES, LOOK, putTuft, shades, STEEL, timber, TOOLS, tuft } from '../props.js';
import { HELD } from '../tools.js';
import { worldToScreen } from '../view.js';
import { boneOf, disc, drawBits, glow, INK, inked, line, noise, painted, part, put, smooth, star, TAU } from './kit.js';

// Margherita: her cat, on her shoulder, on the floor and in his face; the stone that comes from the sky, the hole, the comet, and all of it on all sides; the pan, and what one sees after it.

const WARM = '#ffdf9a', params = getChar('margherita').carisma.params, numbers = (move) => { const m = getChar('margherita').moves[move]; return m.projectile ?? m.hazard ?? m.helper; };
const glint = () => painted('glint', 64, 64, (g) => { star(g, 31, 0.1); g.fillStyle = 'rgba(190, 210, 255, 0.9)'; g.fill(); g.rotate(Math.PI / 4); star(g, 15, 0.2); g.fillStyle = '#dfe8ff'; g.fill(); disc(g, 0, 0, 6, '#ffffff'); });
const halo = (color) => glow(`halo ${color}`, 120, 120, [[0, '#ffffff'], [0.2, color], [1, 'rgba(0, 0, 0, 0)']]);

// --- The cat -----------------------------------------------------------------------------------------------------------------------------------------
// Painted, a grey tabby: one sheet of all its poses, and its collar alone, which takes the colour of the set and says whose it is. Its feet are on y 0 of a pose, up is less, and it looks to the right.
// Of each kind of pose: `box`, from its feet to its left and upper edge, in units; `size` of a pose and `at`, how far down the sheet the first row is, in pixels, FINE to a unit; how many go in a row.
const FINE = 2.4, SITS = 16, FILES = ['cat', 'cat-collar'].map((name) => `assets/own/${name}.webp`);
export const POSES = {
  sits: { box: [-46, -54], size: [156, 204], at: 0, cols: 6 },
  bristles: { box: [-33, -56], size: [158, 139], at: 612, cols: 6 },
  hangs: { box: [-32, -47], size: [82, 202], at: 751, cols: 6 },
  runs: { box: [-49, -51], size: [230, 127], at: 953, cols: 4 },
  leaps: { box: [-54, -66], size: [235, 175], at: 1334, cols: 4 },
  strikes: { box: [-48, -56], size: [206, 132], at: 1684, cols: 4 },
};
const asked = {}, dyed = new Map(); // its two pictures, asked for with the first match that has it; and the sheet in each colour
const come = () => { for (const file of FILES) { const img = (asked[file] ??= loadPicture(file)); if (!isHere(img)) img.now?.(); } }; // what did not come is asked for again at the next match
function sheetIn(color) {
  const [fur, collar] = FILES.map((file) => asked[file]); if (!dyed.has(color) && [fur, collar].every((img) => img && isHere(img))) dyed.set(color, canvas(fur.naturalWidth, fur.naturalHeight, (g) => {
    g.drawImage(collar, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = color; g.fillRect(0, 0, fur.naturalWidth, fur.naturalHeight); g.globalCompositeOperation = 'destination-in'; g.drawImage(collar, 0, 0); g.globalCompositeOperation = 'destination-over'; g.drawImage(fur, 0, 0);
  }));
  return dyed.get(color);
}
// Until they are here: only as much of a cat as is needed to see where it is, because its blow counts.
const shape = (color) => painted(`cat ${color}`, 80, 60, (g) => { g.fillStyle = '#8d9096'; for (const [x, y, w, h] of [[-4, 8, 26, 11], [22, -4, 10, 9]]) { g.beginPath(); g.ellipse(x, y, w, h, 0, 0, TAU); g.fill(); } line(g, '#8d9096', 6, -28, 6, -36, -20); disc(g, 14, 2, 4, color); });
const shade = () => glow('under the cat', 72, 14, [[0, 'rgba(10, 6, 14, 0.5)'], [0.5, 'rgba(10, 6, 14, 0.32)'], [1, 'rgba(10, 6, 14, 0)']]);
// Its feet are at `x`, `y`; `k`: how large it is of itself; `a`: how far it is turned round the middle of its trunk, MID above its feet. On the floor, and little above it, it has a shade.
const MID = 20;
function putCat(ctx, view, color, [kind, i], x, y, dir, a = 0, k = 1) {
  const from = sheetIn(color), { box: [l, t], size: [w, h], at, cols } = POSES[kind], c = worldToScreen(view, x, y), s = k * view.scale, low = part(1 - y / 60); if (low > 0) { ctx.save(); ctx.globalAlpha *= low; put(ctx, view, shade(), x, 1, k * (0.7 + 0.3 * low)); ctx.restore(); }
  ctx.save(); ctx.translate(c.sx, c.sy); ctx.scale(dir * s, s); if (a) { ctx.translate(0, -MID); ctx.rotate(a); ctx.translate(0, MID); }
  if (from) ctx.drawImage(from, (i % cols) * w, at + Math.floor(i / cols) * h, w, h, l, t, w / FINE, h / FINE); else ctx.drawImage(shape(color), -40, -50, 80, 60);
  ctx.restore();
}
const STRIDE = 13, RUNS = 10; // units of a step, and steps until it is as it was
const running = (x) => ['runs', ((Math.floor(x / STRIDE) % RUNS) + RUNS) % RUNS];
const among = (from, to, u) => Math.min(to, from + Math.floor((to - from + 1) * part(u)));
const climbs = (u) => ['leaps', 2 - among(0, 2, u)], drops = (u) => ['leaps', among(3, 6, u)], CROUCH = ['leaps', 0]; // up to her shoulder, long and then gathered, so that it does not pass before her face; down from it; and it sits on the floor
const SWING = 6, BLINK = 4; // ticks of a pose of its tail; and the pose in which it shuts its eyes, every other time
function sitting(tick, calm) { const n = calm ? BLINK : Math.floor(tick / SWING) % (2 * SITS); return ['sits', !calm && (n === BLINK || n === BLINK + 1) ? SITS + n - BLINK : n % SITS]; }
const toAndFro = (kind) => (tick, calm) => { const n = calm ? 2 : Math.floor(tick / 4) % 10; return [kind, n < 6 ? n : 10 - n]; }, bristling = toAndFro('bristles'), hanging = toAndFro('hangs'); // its tail goes from one side to the other

const LEAP = { back: 40, on: 14, wild: 0.35 }; // ticks: before it may strike again it runs to her, and jumps on her shoulder; of its patience, when its back goes up
const SEAT = { behind: 11, wide: 39, deep: 8, down: 11, wary: -4, beyond: 62 }; // units: behind the shoulder that is farther back; from one shoulder to the other, and how far back her back is when she stands sideways and they are one before the other; lower than her neck; with its back up it stands farther in, its four feet together on top of her shoulder; and past her head when she lies
const HANGS = { down: 20, on: 4 }; // units: when she is struck it slips off her shoulder and hangs on the back of her jacket by its claws, as she leans, and her face is seen: its middle that far under her neck, and its feet that much inside her outline
const THROWN = [7, 20, 33]; // ticks after she let go of who she throws: it is on the floor, it jumps, it sits again
const isStruck = (f) => /hitstun|held|dizzy/.test(f.action), isWary = (f) => f.carisma.near / params.patience > LEAP.wild || f.action === 'knockdown' || isStruck(f);
// A point of her as she is drawn, from the point of a bone: a finisher may have her flat, or turned about the middle of her body (cast.js).
function drawnAt({ f, body, size }, x, y) {
  const [wide, tall] = f.pressed ?? [1, 1], a = (f.turn ?? 0) * f.facing * body.facing, mid = 100 * size * tall, dx = x * wide, up = y * tall - mid;
  return [dx * Math.cos(a) + up * Math.sin(a), up * Math.cos(a) - dx * Math.sin(a) + mid];
}
// Her trunk as it is drawn, before the way she looks: her neck, the way up along it, and how far from the middle of it the shoulder is that is behind, however she turns.
function trunkOf(one) {
  const { bones, size } = one, at = (id, end) => { const b = boneOf(bones, id); return drawnAt(one, b[`x${end}`], b[`y${end}`]); }, [x1, y1] = at('torso', 1), neck = at('torso', 2), long = Math.hypot(neck[0] - x1, neck[1] - y1), up = [(neck[0] - x1) / long, (neck[1] - y1) / long];
  const both = ['armF_u', 'armB_u'].map((id) => { const [x, y] = at(id, 1); return (y - neck[1]) * up[0] - (x - neck[0]) * up[1]; }), turned = part(1 - ((both[0] - both[1]) / (SEAT.wide * size)) ** 2);
  return { neck, up, far: Math.hypot(Math.max(...both), SEAT.deep * size * Math.sqrt(turned)) };
}
const liesIn = ({ up }) => part(1 - 2 * up[1]), leanOf = ({ up }) => Math.atan2(...up); // from 0, she stands, to 1, she lies; and how far she leans ahead
const behind = ({ f, body }, { neck: [x, y], up }, far, along) => [f.x + body.facing * (x - up[1] * far + up[0] * along), f.y + y + up[0] * far + up[1] * along]; // so far behind the middle of it, and so far up along it from her neck
// Where it sits: on the shoulder that is behind, however far she leans and turns; when she lies, on the floor by her head; and on the floor when she is as flat as paper, which has no shoulder.
function seatOf(one) {
  const { f, size } = one, trunk = trunkOf(one), [x, y] = behind(one, trunk, trunk.far + (SEAT.behind + (isWary(f) ? SEAT.wary : 0)) * size, SEAT.beyond * size * liesIn(trunk));
  return [x, f.pressed ? 0 : Math.max(0, y - SEAT.down * size)];
}
const leaned = ([x, y], dir, a) => [x + dir * MID * Math.sin(a), y + MID * (Math.cos(a) - 1)]; // where to put it, turned so far, for its feet to stay there
const arc = (from, to, high, u) => [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u + 4 * high * u * (1 - u)];
function drawCat(ctx, view, state, one, color, calm) {
  const { f, body } = one, dir = body.facing, seat = seatOf(one), out = state.bodies.find((b) => b.owner === f.idx), { away, near } = f.carisma;
  if (out) { (out.move === params.paw ? drawPaw : drawRun)(ctx, view, seat, out, color, calm); return; }
  if (away > 0) { // it comes back from behind her
    const t = LEAP.back - away, runs = LEAP.back - LEAP.on, foot = [f.x - 46 * dir, 0]; if (t < 0) return;
    if (t < runs) { const x = foot[0] - 7 * dir * (runs - t); ctx.save(); ctx.globalAlpha = part(t / 8); putCat(ctx, view, color, running(x * dir), x, 0, dir); ctx.restore(); return; }
    const u = (t - runs) / LEAP.on; putCat(ctx, view, color, climbs(u), ...arc(foot, seat, 24, u), dir, -0.3 * (1 - u)); return;
  }
  const m = f.action === 'attack' ? getMove(f) : null; if (m === getChar('margherita').moves.zampata && f.actionTick < m.startup) { const u = f.actionTick / m.startup; putCat(ctx, view, color, drops(u), ...arc(seat, [f.x + m.helper.x * dir, 0], 16, u), dir, 0.25 * u); return; }
  if (m?.kind === 'throw' && f.moveConnect === 'hit') { const spot = [f.x - 54 * f.facing, 0], t = m.hitstop - state.hitstop + Math.max(0, f.actionTick - m.startup - m.active), [lands, goes, sits] = THROWN; // it gets out of the way, looks, and comes back
    if (t >= sits) putCat(ctx, view, color, sitting(state.tick, calm), ...seat, dir); else if (t >= lands && t < goes) putCat(ctx, view, color, CROUCH, ...spot, f.facing); else { const u = t < lands ? t / lands : (sits - t) / (sits - goes); putCat(ctx, view, color, t < lands ? drops(u) : climbs(1 - u), ...arc(seat, spot, 22, u), t < lands ? -f.facing : f.facing, t < lands ? 0.2 * u : -0.3 * u); } return; }
  if (f.carried || (f.pressed && f.y > 0)) { const way = f.carried ?? dir; putCat(ctx, view, color, running(seat[0] * way), ...seat, way); return; } // on somebody's back, or flat and something carries her: it runs along
  const wild = near / params.patience, wary = isWary(f), shakes = calm || !wary ? 0 : (0.5 + 1.5 * wild) * Math.sin(1.9 * state.tick);
  const trunk = trunkOf(one), a = leanOf(trunk), size = f.scale ?? 1;
  if (isStruck(f)) { const [x, y] = behind(one, trunk, trunk.far - HANGS.on * one.size, -HANGS.down * one.size); putCat(ctx, view, color, hanging(state.tick, calm), x + shakes, y - MID, dir, a, size); return; }
  if (wary) { const stands = Math.min(0, a) * (1 - liesIn(trunk)); putCat(ctx, view, color, bristling(state.tick, calm), ...leaned([seat[0] + shakes, seat[1]], dir, stands), dir, stands, size); return; } // she leans back: it does too, or its head would come before her face; she leans ahead: it stays upright, above her
  putCat(ctx, view, color, seat[1] > 0 ? sitting(state.tick, calm) : CROUCH, ...seat, dir, 0, size);
}
function drawRun(ctx, view, seat, b, color, calm) {
  if (!calm) for (const i of [0, 1, 2]) { const u = ((b.tick + 4 * i) % 12) / 12; ctx.save(); ctx.globalAlpha = 0.6 * (1 - u); putTuft(ctx, tuft('dust', '214, 190, 156', '150, 122, 90'), worldToScreen(view, b.x - b.facing * (30 + 40 * u), 5 + 9 * u), (6 + 9 * u) * view.scale, i + u); ctx.restore(); }
  putCat(ctx, view, color, running(b.tick * numbers(b.move).vx), b.x, 0, b.facing);
}
const PAWS = 36; // units from its feet to the end of its paw, ahead
function drawPaw(ctx, view, seat, b, color) {
  const { startup, active, recovery, hitbox: { x, y, w, h } } = numbers(b.move), front = b.x + b.facing * (x + w / 2), at = [front - b.facing * PAWS, y - 4], since = b.tick - startup;
  if (since < 0) { const u = part((b.tick + 1) / startup); putCat(ctx, view, color, u < 0.5 ? ['leaps', among(1, 2, 2 * u)] : ['strikes', among(0, 1, 2 * u - 1)], ...arc(seat, at, 12, u * u), b.facing); return; }
  drawClaws(ctx, view, { x: b.x + b.facing * (x + w * 0.22), y: y + h / 2, dir: b.facing, color }, since); const u = part((since - active) / recovery); putCat(ctx, view, color, ['strikes', u > 0 ? among(4, 6, u) : among(2, 3, since / active)], at[0] + b.facing * 12 * u, at[1] * (1 - u * u), b.facing, 0.35 * u);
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
  if (t < falls) putCat(ctx, view, color, drops(t / falls), at, y - 0.5 * t * t, dir, 0.2); else putCat(ctx, view, color, running(8 * lands), at, 0, -dir); ctx.restore();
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
  paints(color) { come(); sheetIn(color); shape(color); shade(); glint(); halo(color); stone(); flame(); tail(color); comet(); hole(); swirl(color); nova(color); tuft('dust', '214, 190, 156', '150, 122, 90'); PLANETS.forEach((_, i) => planet(i)); },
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
