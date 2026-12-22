import { getMove } from '../sim/moves.js';
import { STAGE } from '../sim/constants.js';

// What a super is made of, drawn over the bodies: the simulation has only a box that hits. The box hits all that is in it at its first tick: so what is
// drawn is all over the box at that tick, and not on its way there.
// The clock is that of the move, `t`: ticks from when its box opens, less than zero before. It stands still when the bodies do, so a blow stops the
// picture with them; what must not die in that stop (snow, dust) goes by the tick of the game.
// The shapes are painted once, at the first super that needs them; in a frame there are only copies of them.

const PX = 2; // pixels a unit in what is painted here, if it is drawn as big as it is painted: more than a phone shows of one
// Always the same number for the same i, 0..1.
const noise = (i) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };
const part = (v) => Math.max(0, Math.min(1, v));

// A sheet of pictures, `cols` by `rows`, each w by h units. `paint(g, col, row)` draws one, in units from the lower left corner of its own, y up.
// `edge`: a dark line all around each, so that it is read on any wall: its shape in one colour, moved to the eight sides, under it.
function sheetOf(w, h, cols, rows, paint, { edge = '#1c120a', px = PX } = {}) {
  const blank = () => { const cv = document.createElement('canvas'); cv.width = w * px * cols; cv.height = h * px * rows; return cv; };
  const ink = blank(), g = ink.getContext('2d');
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    g.save(); g.setTransform(px, 0, 0, -px, col * w * px, (row + 1) * h * px); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.lineCap = 'round'; g.lineJoin = 'round';
    paint(g, col, row); g.restore();
  }
  if (!edge) return { img: ink, w, h, px };
  const shade = blank(), s = shade.getContext('2d'), out = blank(), o = out.getContext('2d');
  s.drawImage(ink, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = edge; s.fillRect(0, 0, shade.width, shade.height);
  for (let i = 0; i < 8; i++) o.drawImage(shade, 0.75 * px * Math.cos((i * Math.PI) / 4), 0.75 * px * Math.sin((i * Math.PI) / 4));
  o.drawImage(ink, 0, 0);
  return { img: out, w, h, px };
}
// One picture of a sheet: its middle at x, its foot `up` over the floor, `size` times as big.
function put(ctx, { img, w, h, px }, col, row, x, up, size = 1) {
  ctx.drawImage(img, col * w * px, row * h * px, w * px, h * px, x - (w * size) / 2, -up - h * size, w * size, h * size);
}
const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fill(); };
const oval = (g, x, y, rx, ry, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, 2 * Math.PI); g.fill(); };
function line(g, width, ...at) { g.lineWidth = width; g.beginPath(); g.moveTo(at[0], at[1]); for (let i = 2; i < at.length; i += 2) g.lineTo(at[i], at[i + 1]); g.stroke(); }

// --- La Tormenta di Renne: the team comes down from the sky behind him, is all over the box when it opens, and gallops away, in the snow -----
const DEER = { w: 132, h: 116, steps: 4, size: 1.5 }; // the cell of one, in units; the pictures of its gallop; how big it is drawn: its back is at the height of his belt
const COAT = '#a0703c', FAR = '#6e4a26', HOOF = '#2c1b0e', PALE = '#efe2c8', HORN = '#e6d3a4';
// The four legs at each step of the gallop: [hip x, the angle of the thigh, the angle of the shin on it], degrees from straight down, forward positive.
const GALLOP = [
  [[38, 50, -70], [44, 35, -80], [74, -40, 75], [80, -55, 60]], // gathered under him
  [[38, 10, -30], [44, -10, -20], [74, 20, 30], [80, 5, 40]],
  [[38, -55, -10], [44, -65, 0], [74, 60, 10], [80, 70, 0]],    // stretched
  [[38, -20, -45], [44, -35, -30], [74, 25, 55], [80, 40, 45]],
];
function paintDeer(g, step, lead) { // the second row: the one with the red nose
  const rad = Math.PI / 180, fur = g.createLinearGradient(0, 70, 0, 34); // the light is on its back: from there to under its belly
  fur.addColorStop(0, '#cf9a5e'); fur.addColorStop(0.5, COAT); fur.addColorStop(1, '#573a1d');
  GALLOP[step].forEach(([hip, thigh, shin], i) => { // legs, behind the body
    const kx = hip + 20 * Math.sin(thigh * rad), ky = 44 - 20 * Math.cos(thigh * rad), fx = kx + 20 * Math.sin((thigh + shin) * rad), fy = ky - 20 * Math.cos((thigh + shin) * rad);
    g.strokeStyle = i % 2 ? COAT : FAR; line(g, 6, hip, 44, kx, ky, fx, fy);
    g.strokeStyle = HOOF; line(g, 6.5, fx, fy, fx + 0.1, fy - 2.5);
  });
  g.fillStyle = PALE; oval(g, 27, 56, 6, 4, 0.5); // tail
  g.fillStyle = fur; oval(g, 60, 50, 32, 15);
  g.strokeStyle = fur; line(g, 15, 82, 54, 100, 76); // neck
  g.fillStyle = PALE; oval(g, 84, 45, 9, 12, -0.3); // the fur of the chest
  g.fillStyle = fur; oval(g, 108, 80, 13, 8, -0.15); // head
  g.beginPath(); g.moveTo(97, 84); g.lineTo(91, 95); g.lineTo(103, 87); g.fill(); // ear
  g.strokeStyle = HORN; line(g, 3, 101, 86, 95, 102, 83, 112); line(g, 3, 95, 102, 104, 113); line(g, 3, 89, 107, 80, 101); line(g, 3, 98, 94, 109, 104);
  g.strokeStyle = '#d8262a'; line(g, 5, 88, 67, 96, 60); // collar
  g.fillStyle = '#f2c94c'; dot(g, 94, 56, 3.2); // and its bell
  g.fillStyle = '#16100a'; dot(g, 109, 83, 1.8); // eye
  g.fillStyle = lead ? '#ff2a1f' : HOOF; dot(g, 121, 79, lead ? 5.5 : 3); // nose
  if (lead) { g.fillStyle = '#ffd0c8'; dot(g, 122.5, 81, 1.6); }
}
let deer = null;
const TEAM = 5, FIRST = 60, GAP = 100; // how many; units ahead of him the last of them comes down at; units from one to the next: 60 to 460, the box is 0 to 500
const ROW = [16, 44, 2, 52, 28], LATE = [0, 1, 0, 1, 0], BACK_FIRST = [3, 1, 4, 0, 2]; // units over the floor each gallops at; ticks after the box opens it gets there; the order they are drawn in: the higher are farther
const DIVE = 12, SPEED = 26, FALL = 30; // ticks it takes to come down; units a tick forward, and down
const FLAKES = 12, GUST = 660, STORM = 26; // snow: how many, units it blows over; ticks from when the box opens to the end
function tormenta(ctx, t, tick) {
  deer ??= sheetOf(DEER.w, DEER.h, DEER.steps, 2, paintDeer, { px: PX * DEER.size });
  const much = Math.min(part((t + DIVE + 1) / 3), part((STORM - t) / 6));
  ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.8 * much;
  for (let i = 0; i < FLAKES; i++) { // the wind has it: short strokes, all one way
    const x = (noise(i) * GUST + tick * (18 + 12 * noise(i + 31))) % GUST, y = 24 + 230 * noise(i + 57) + 8 * Math.sin(tick * 0.5 + i);
    ctx.fillRect(x - 100, -y, 18 + 26 * noise(i + 9), 3.4);
  }
  ctx.globalAlpha = much;
  for (let j = 0; j < TEAM; j++) {
    const i = BACK_FIRST[j], since = t - LATE[i], up = since < 0 ? ROW[i] - FALL * since : ROW[i] + 4 * Math.abs(Math.sin(since * 0.9 + i));
    put(ctx, deer, (t + DIVE + 2 * i) % DEER.steps, i === TEAM - 1 ? 1 : 0, FIRST + GAP * i + SPEED * since, up, DEER.size);
  }
}

// Where the hand is that holds what he holds: the end of that forearm (props.js), as the bones of his body have it in this frame, the painted one and the one in 3D,
// whose hands go where these are. In units from the floor under him, ahead and up, into `out`. Null if he is not among who is drawn.
const GRIPS = 'armF_l';
function handOf(cast, f, out) {
  for (const one of cast) {
    if (one.f.idx !== f.idx) continue;
    for (const b of one.bones) if (b.id === GRIPS) { out.x = b.x2 * one.body.facing * f.facing; out.up = one.f.y + b.y2; return out; } // in some poses he turns his back
  }
  return null;
}

// --- La Cacciata dal Tempio: the whip of cords, a table of the money changers turned over, and its coins in the air -----------------------
const WHIP = { long: 110, down: 0.75, back: 1.5, lash: 9, lasts: 26, thick: 6 }; // units of cord; radians under straight ahead it is at when it cracks: its end is in his box then, 5 to 115 ahead and 60 to 190 up; radians: half of how far back over his shoulder it goes; ticks of one lash; ticks he lashes for
const TABLE = { x: 70, up: 10, vx: 6, vy: 15, fall: 0.55, turn: 0.3, flies: 27, early: 5, size: 1.5 }; // beside what he moves by himself; it is in the air already when the box opens
const COINS = 9, PURSE = { x: 50, up: 110, every: 2.5, flies: 16, early: 4, size: 1.6 }, CRACK = 2, TEMPLE = 32; // how big the coins and the crack are drawn
function paintTable(g) {
  g.fillStyle = '#f2c94c'; dot(g, 30, 41, 4); dot(g, 39, 41, 4); dot(g, 34.5, 47, 4); // what is on it
  g.strokeStyle = '#6b4320'; line(g, 6, 16, 30, 11, 5); line(g, 6, 64, 30, 69, 5); line(g, 3, 14, 17, 66, 17);
  g.fillStyle = '#9a6a35'; g.fillRect(5, 30, 70, 8);
}
function paintBit(g, col) { // a coin seen flat, the same on its edge, the crack of the whip
  if (col === 0) { g.fillStyle = '#f2c94c'; dot(g, 16, 16, 6.5); g.fillStyle = '#c9971c'; dot(g, 16, 16, 4); g.fillStyle = '#f9e08a'; dot(g, 14.5, 17.5, 1.7); }
  if (col === 1) { g.fillStyle = '#f2c94c'; oval(g, 16, 16, 2.4, 6.5); }
  if (col === 2) { g.fillStyle = '#fff6c8'; g.beginPath(); for (let i = 0; i < 8; i++) g.lineTo(16 + (i % 2 ? 4 : 14) * Math.cos((i * Math.PI) / 4), 16 + (i % 2 ? 4 : 14) * Math.sin((i * Math.PI) / 4)); g.fill(); }
}
let table = null, bits = null;
function cacciata(ctx, t, tick, f, move, run, hand) {
  table ??= sheetOf(80, 56, 1, 1, paintTable, { px: PX * TABLE.size }).img; bits ??= sheetOf(32, 32, 3, 1, paintBit, { px: PX * CRACK });
  ctx.globalAlpha = part((TEMPLE - t) / 6);
  const flown = t + TABLE.early;
  if (flown < TABLE.flies) { // it turns in the air: the one thing here that is not put as it is
    ctx.save(); ctx.translate(TABLE.x + TABLE.vx * flown, -TABLE.up - TABLE.vy * flown + TABLE.fall * flown * flown - 28); ctx.rotate(TABLE.turn * flown); ctx.drawImage(table, -40 * TABLE.size, -28 * TABLE.size, 80 * TABLE.size, 56 * TABLE.size); ctx.restore();
  }
  for (let i = 0; i < COINS; i++) {
    const a = t + PURSE.early - PURSE.every * i;
    if (a >= 0 && a < PURSE.flies) put(ctx, bits, ((tick + i) >> 1) & 1, 0, PURSE.x + (3 + 7 * noise(i)) * a, PURSE.up - 16 * PURSE.size + (7 + 6 * noise(i + 20)) * a - 0.55 * a * a, PURSE.size);
  }
  if (t < 0 || t >= WHIP.lasts || !hand) return;
  // a lash, from the hand he has over his head: down before him when the box opens, back over his shoulder, and down again; the middle of the cord is late on its end
  const turn = (2 * Math.PI) / WHIP.lash, now = WHIP.down + WHIP.back * (Math.cos(turn * t) - 1), was = WHIP.down + WHIP.back * (Math.cos(turn * (t - 2.2)) - 1);
  const x = hand.x + WHIP.long * Math.cos(now), y = -hand.up + WHIP.long * Math.sin(now);
  ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(hand.x, -hand.up); ctx.quadraticCurveTo(hand.x + 0.55 * WHIP.long * Math.cos(was), -hand.up + 0.55 * WHIP.long * Math.sin(was), x, y);
  ctx.strokeStyle = '#1c120a'; ctx.lineWidth = WHIP.thick + 4; ctx.stroke(); ctx.strokeStyle = '#e2c488'; ctx.lineWidth = WHIP.thick; ctx.stroke();
  if (Math.cos(turn * t) > 0.7) put(ctx, bits, 2, 0, x, -y - 16 * CRACK, CRACK); // it cracks where it is straight
}

// --- La Bottega: all the tools of the workshop come down on the box ----------------------------------------------------------------------
const WOOD = '#c79a5b', STEEL = '#b4bdc7';
function paintTool(g, turn, kind) { // a hammer, a saw, a plane, a nail: each at eight turns, its head to the right in the first
  g.translate(23, 23); g.rotate((turn * Math.PI) / 4);
  if (kind === 0) { g.strokeStyle = WOOD; line(g, 4.5, -16, 0, 10, 0); g.fillStyle = STEEL; g.fillRect(9, -9, 9, 18); }
  if (kind === 1) {
    g.fillStyle = STEEL; g.beginPath(); g.moveTo(-19, -1.5); g.lineTo(6, -6); g.lineTo(6, 6); g.lineTo(-19, 2.5); g.fill();
    g.fillStyle = '#b9824a'; g.fillRect(6, -8, 12, 16); g.fillStyle = '#5b3a1c'; dot(g, 12, 0, 3);
  }
  if (kind === 2) {
    g.fillStyle = '#b9824a'; g.fillRect(-17, -5, 34, 10); dot(g, -9, 6, 4.5); g.fillRect(8, 4, 5, 7);
    g.fillStyle = '#8a5a2b'; g.fillRect(-17, -8, 34, 3); g.fillStyle = STEEL; g.beginPath(); g.moveTo(-2, 4); g.lineTo(4, 4); g.lineTo(7, 12); g.lineTo(3, 12); g.fill();
  }
  if (kind === 3) { g.strokeStyle = STEEL; line(g, 3.5, -15, 0, 12, 0); line(g, 3.5, -15, -6, -15, 6); g.fillStyle = STEEL; g.beginPath(); g.moveTo(12, -1.75); g.lineTo(19, 0); g.lineTo(12, 1.75); g.fill(); }
}
let tools = null;
const TOOLS = 9, EVERY = 1.5, DROP = 28, HIGH = 12, BENCH = 28; // how many; ticks from one to the next; units a tick they fall; ticks each is seen falling for; ticks from when the box opens to the end
const KINDS = 4, STUCK = [6, 2, 0, 6], SIZE = 1.4; // how each stays in the floor: the head of the hammer down, the saw by its blade, the plane flat, the nail by its point
function bottega(ctx, t) {
  tools ??= sheetOf(46, 46, 8, KINDS, paintTool, { px: PX * SIZE });
  ctx.globalAlpha = part((BENCH - t) / 8); ctx.fillStyle = '#ecd6a4';
  for (let j = 0; j < TOOLS; j++) {
    const a = t - EVERY * j, x = 25 + 150 * noise(j + 3); // ticks from when it gets to the floor; the box is from 25 to 175 ahead of him
    if (a < -HIGH) continue;
    if (a < 0) { put(ctx, tools, ((t + HIGH + 3 * j) >> 1) % 8, j % KINDS, x, -DROP * a - 14, SIZE); continue; }
    put(ctx, tools, STUCK[j % KINDS], j % KINDS, x, -14, SIZE);
    if (a < 5) for (let side = -1; side <= 1; side += 2) ctx.fillRect(x + side * (8 + 5 * a) - 3, -(8 + 7 * a - a * a), 7, 2.5); // two shavings
  }
}

// Where he was at a tick of his run, from where he is now: behind him, less than zero.
const wasAt = (run, f, tick) => (run.at[Math.min(tick, run.n - 1)] - f.x) * f.facing;

// --- L'Ih-Oh: he runs and brays; the bray goes before him, the dust stays behind ----------------------------------------------------------
let puff = null, bray = null;
function paintPuff(g) { const soft = g.createRadialGradient(32, 32, 2, 32, 32, 30); soft.addColorStop(0, 'rgba(216, 194, 156, 0.95)'); soft.addColorStop(1, 'rgba(216, 194, 156, 0)'); g.fillStyle = soft; g.fillRect(0, 0, 64, 64); }
function paintBray(g) { g.strokeStyle = '#fff3b0'; g.lineWidth = 10; g.beginPath(); g.arc(-62, 70, 96, -0.6, 0.6); g.stroke(); } // one wave of it: an arc, open behind
const WAVES = 3, PITCH = 12, MOUTH = { x: 30, up: 110, far: 110 }; // of the bray: how many; ticks one takes to go; where they start, ahead of him and up, and how far they get: his box is 10 to 130 ahead, 40 to 180 up
// Painted at the first use. The scenes of the finishers have their dust and his bray from here.
export const dustOf = () => (puff ??= sheetOf(64, 64, 1, 1, paintPuff, { edge: null }));
export const brayOf = () => (bray ??= sheetOf(60, 140, 1, 1, paintBray));
const TRAIL = 2, HANGS = 14, DUSTY = 34; // dust: a puff every two ticks he runs for; ticks it hangs; ticks from when the box opens to the end
function ihoh(ctx, t, tick, f, move, run) {
  const puff = dustOf(), bray = brayOf();
  const much = part((DUSTY - t) / 6), ran = Math.min(t, move.active); // ticks he has run for
  for (let born = 0; born <= ran; born += TRAIL) { // where he was then
    const a = t - born;
    if (a >= HANGS) continue;
    ctx.globalAlpha = 0.7 * much * (1 - a / HANGS);
    put(ctx, puff, 0, 0, -24 + wasAt(run, f, born) - 20 * noise(born) * (a / HANGS), -14 + 2.5 * a, 0.8 + 0.07 * a);
  }
  if (t >= move.active) return;
  ctx.globalAlpha = 0.55 * much;
  for (let i = 0; i < 2; i++) put(ctx, puff, 0, 0, 36 * Math.cos(tick * 0.6 + i * Math.PI), -20 + 10 * Math.sin(tick * 0.6 + i * Math.PI), 0.9); // and it whirls at his hooves
  for (let i = 0; i < WAVES; i++) {
    const gone = ((tick + (i * PITCH) / WAVES) % PITCH) / PITCH, size = 0.55 + 0.6 * gone;
    ctx.globalAlpha = much * (1 - gone * gone);
    put(ctx, bray, 0, 0, MOUTH.x + MOUTH.far * gone, MOUTH.up - 70 * size, size);
  }
}

// --- L'Aratura: he ploughs the stable; the furrow stays open behind him, from where he began, and the clods fly -----------------------------
let clods = null;
function paintClod(g, kind) { // three lumps of earth, each of crumbs stuck together: dark and wide below, lit from above; a root in each, and grass on the last
  const k = 31 * kind;
  for (let i = 0; i < 10; i++) {
    const up = i / 9, x = 12 + (noise(k + i) - 0.5) * (15 - 8 * up), y = 5 + 11 * up + 2 * (noise(k + i * 3.7) - 0.5), r = 5 - 2.2 * up + 1.2 * noise(k + i * 1.9);
    g.fillStyle = up < 0.4 ? '#3a2414' : up < 0.75 ? '#573620' : '#7a5232'; oval(g, x, y, r, 0.8 * r, 3 * noise(k + i));
  }
  g.fillStyle = '#9a6e45'; for (let i = 0; i < 4; i++) dot(g, 8 + 8 * noise(k + 50 + i), 14 + 4 * noise(k + 60 + i), 0.9); // crumbs in the light
  g.fillStyle = '#24160b'; for (let i = 0; i < 5; i++) dot(g, 5 + 14 * noise(k + 70 + i), 5 + 8 * noise(k + 80 + i), 0.8);  // holes
  g.strokeStyle = '#c9b48a'; line(g, 0.6, 15, 9, 19, 7, 21, 4 + 3 * noise(k));
  if (kind === 2) { g.strokeStyle = '#5c9a46'; line(g, 1.4, 9, 16, 7, 22); line(g, 1.4, 12, 17, 13, 23); line(g, 1.4, 15, 16, 18, 21); }
}
const HEAPS = 36, HEAP = 2, FLY = { every: 1.5, lasts: 12, most: 20, size: 1.4 }; // units from one heap of earth to the next beside the furrow; the clods that fly: ticks from one to the next, ticks in the air, how many in all
function aratura(ctx, t, tick, f, move, run) {
  clods ??= sheetOf(24, 24, 3, 1, paintClod, { px: PX * HEAP }); const puff = dustOf();
  const back = (run.from - f.x) * f.facing, ahead = run.far + back; // from him: to where he began, behind, and to where he got to at most, which is before him if he has been pushed back
  ctx.globalAlpha = part((move.active + move.recovery - t) / 10); // it closes when he has done
  ctx.fillStyle = '#1d120a'; ctx.fillRect(back, 4, ahead + 20 - back, 10); // the furrow, in front of the line they stand on
  for (let x = back + HEAPS / 2, i = 0; x < ahead + 10; x += HEAPS, i++) put(ctx, clods, i % 3, 0, x, -8 - 3 * noise(i), HEAP);
  for (let n = 0; n < FLY.most; n++) { // thrown up and back from his hooves, where he was then
    const born = FLY.every * n, a = t - born, vy = 9 + 7 * noise(n + 7);
    if (born > move.active || a < 0 || a >= FLY.lasts) continue;
    put(ctx, clods, n % 3, 0, 24 + wasAt(run, f, Math.floor(born)) - (1 + 5 * noise(n)) * a, vy * a * (1 - a / FLY.lasts), FLY.size);
  }
  if (t >= move.active) return;
  ctx.globalAlpha = 0.6;
  for (let i = 0; i < 2; i++) put(ctx, puff, 0, 0, 30 - 50 * i + 8 * Math.sin(tick * 0.7 + i), -22, 1); // dust at his hooves, as long as he runs
}

// --- Il Peccato: the coils close on the box, the apple comes down in the middle of it; who is hit has bitten it ------------------------------
let coil = null, apple = null, venom = null;
function paintCoil(g) { // one turn of the serpent
  const lean = -0.3; // it leans, as a turn of a spring does
  g.translate(40, 50); g.rotate(lean);
  g.strokeStyle = '#2f9a4d'; g.lineWidth = 20; g.beginPath(); g.ellipse(0, 0, 20, 36, 0, 0, 2 * Math.PI); g.stroke();
  g.strokeStyle = '#c4f2a6'; g.lineWidth = 6; g.beginPath(); g.ellipse(0, 0, 13, 29, 0, 0, 2 * Math.PI); g.stroke(); // its belly, inside
  g.fillStyle = '#1b5e2e'; for (let i = 0; i < 12; i++) dot(g, 25 * Math.cos(i * 0.5236 + 0.2), 41 * Math.sin(i * 0.5236 + 0.2), 3); // the scales of its back
}
function paintApple(g, bitten) {
  g.strokeStyle = '#5b3a1c'; line(g, 3, 28, 40, 31, 53);
  g.fillStyle = '#3fae5a'; oval(g, 39, 50, 8, 4, 0.5); // leaf
  g.fillStyle = '#d8262a'; dot(g, 20, 26, 16); dot(g, 36, 26, 16); oval(g, 28, 21, 19, 16);
  g.fillStyle = '#ff8f86'; oval(g, 16, 33, 3.5, 7, 0.5);
  if (!bitten) return;
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#f7ecc8'; dot(g, 51, 27, 14); // its flesh, where the teeth went
  g.globalCompositeOperation = 'destination-out'; dot(g, 55, 27, 11);
}
function paintVenom(g) { g.fillStyle = '#6dff8f'; dot(g, 6, 6, 4.2); g.fillStyle = '#eaffef'; dot(g, 4.8, 7.4, 1.3); }
const COILS = 5, TURN = 2, FIRST_COIL = 40, COIL_GAP = 38, EDEN = { x: 125, up: 118, fall: 26, size: 1.3 }, DROPS = 6, GARDEN = 26; // the coils: how many, ticks one takes to close, the last as the box opens, where the first is and units to the next, each over half of the one before: her box is 20 to 230 ahead; the apple: where it stops, units a tick it falls; ticks to the end
function peccato(ctx, t, tick, f) {
  coil ??= sheetOf(80, 100, 1, 1, paintCoil); apple ??= sheetOf(56, 60, 2, 1, paintApple, { px: PX * EDEN.size }); venom ??= sheetOf(12, 12, 1, 1, paintVenom);
  const much = part((GARDEN - t) / 6), up = t < 0 ? EDEN.up - EDEN.fall * t : EDEN.up + 4 * Math.sin(tick * 0.25);
  ctx.globalAlpha = much;
  for (let i = 0; i < COILS; i++) {
    const size = part((t + TURN * (COILS - i)) / TURN);
    if (size > 0) put(ctx, coil, 0, 0, FIRST_COIL + COIL_GAP * i, 20 + 50 * (1 - size) + 5 * Math.sin(tick * 0.3 + 2 * i), size);
  }
  put(ctx, apple, f.moveConnect === 'hit' ? 1 : 0, 0, EDEN.x, up, EDEN.size);
  if (f.moveConnect !== 'hit') return;
  for (let i = 0; i < DROPS; i++) { // and the venom goes up from it
    const gone = ((tick + 3 * i) % 18) / 18;
    ctx.globalAlpha = much * (1 - gone);
    put(ctx, venom, 0, 0, EDEN.x + 60 * (noise(i) - 0.5) + 6 * Math.sin(tick * 0.4 + i), up + 30 + 70 * gone, 1 + gone);
  }
}

// By the move: what draws it, and the ticks it is seen for, before its box opens and after.
const DRAWN = {
  tormenta: { draw: tormenta, before: DIVE, after: STORM },
  cacciata: { draw: cacciata, before: TABLE.early, after: TEMPLE },
  bottega: { draw: bottega, before: HIGH, after: BENCH },
  ihoh: { draw: ihoh, before: 0, after: DUSTY },
  aratura: { draw: aratura, before: 0, after: Infinity }, // as long as the move
  peccato: { draw: peccato, before: TURN * COILS, after: GARDEN },
};

const LONGEST = 64; // ticks of a run that are kept: more than the box of any of them is open for
export function createSupers() {
  // By the fighter, the run of his super: where he stood when he called it, how far from there he has got at most, and where he was at each tick since its box opened.
  // The state does not tell them: the other one and a wall slow him and stop him before his ticks say, and a body that comes down at a wall pushes him back.
  const hand = { x: 0, up: 0 }, runs = [], runOf = (f) => (runs[f.idx] ??= { from: f.x, far: 0, n: 0, at: new Int16Array(LONGEST) });
  return {
    note(ev, state) { if (ev.type === 'superflash') { const f = state.fighters[ev.idx], run = runOf(f); run.from = f.x; run.far = 0; run.n = 0; } },
    // Over the bodies. `view`: that of the stage; `cast`: who is drawn in this frame, with his bones (cast.js).
    draw(ctx, view, state, cast) {
      for (const f of state.fighters) {
        const made = f.action === 'attack' ? DRAWN[f.moveId] : undefined;
        if (!made) continue;
        const move = getMove(f), t = f.actionTick - move.startup - state.freeze, k = view.scale, run = runOf(f); // the game stands still before it, at its tick 0: those ticks are counted too
        if (t < -made.before || t >= made.after) continue;
        if (t >= 0) { for (const last = Math.min(t, LONGEST - 1); run.n <= last; run.n++) run.at[run.n] = f.x; run.far = Math.max(run.far, (f.x - run.from) * f.facing); } // a tick that was not drawn: he was here, as far as is known
        ctx.save();
        ctx.transform(k * f.facing, 0, 0, k, view.offX + f.x * k, view.offY + STAGE.FLOOR_Y * k); // from here on: units from the floor under him, x the way he looks, y down
        made.draw(ctx, t, state.tick, f, move, run, handOf(cast, f, hand));
        ctx.restore();
      }
    },
  };
}
