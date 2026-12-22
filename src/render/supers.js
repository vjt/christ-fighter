import { getMove } from '../sim/moves.js';
import { STAGE } from '../sim/constants.js';

// What a super is made of, drawn over the bodies: the simulation has only a box that hits. The box hits all that is in it at its first tick: so what is
// drawn is all over the box at that tick, and not on its way there.
// The clock is that of the move, `t`: ticks from when its box opens, less than zero before. It stands still when the bodies do, so a blow stops the
// picture with them; what must not die in that stop (snow, dust) goes by the tick of the game.
// The shapes are painted once, at the first super that needs them; in a frame there are only copies of them.

const PX = 2; // pixels a unit in what is painted here: more than a phone shows of one
// Always the same number for the same i, 0..1.
const noise = (i) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };
const part = (v) => Math.max(0, Math.min(1, v));

// A sheet of pictures, `cols` by `rows`, each w by h units. `paint(g, col, row)` draws one, in units from the lower left corner of its own, y up.
// `edge`: a dark line all around each, so that it is read on any wall: its shape in one colour, moved to the eight sides, under it.
function sheetOf(w, h, cols, rows, paint, edge = '#1c120a') {
  const blank = () => { const cv = document.createElement('canvas'); cv.width = w * PX * cols; cv.height = h * PX * rows; return cv; };
  const ink = blank(), g = ink.getContext('2d');
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    g.save(); g.setTransform(PX, 0, 0, -PX, col * w * PX, (row + 1) * h * PX); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.lineCap = 'round'; g.lineJoin = 'round';
    paint(g, col, row); g.restore();
  }
  if (!edge) return ink;
  const shade = blank(), s = shade.getContext('2d'), out = blank(), o = out.getContext('2d');
  s.drawImage(ink, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = edge; s.fillRect(0, 0, shade.width, shade.height);
  for (let i = 0; i < 8; i++) o.drawImage(shade, 1.5 * Math.cos((i * Math.PI) / 4), 1.5 * Math.sin((i * Math.PI) / 4));
  o.drawImage(ink, 0, 0);
  return out;
}
// One picture of a sheet: its middle at x, its foot `up` over the floor, `size` times as big.
function put(ctx, sheet, w, h, col, row, x, up, size = 1) {
  ctx.drawImage(sheet, col * w * PX, row * h * PX, w * PX, h * PX, x - (w * size) / 2, -up - h * size, w * size, h * size);
}
const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fill(); };
const oval = (g, x, y, rx, ry, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, 2 * Math.PI); g.fill(); };
function line(g, width, ...at) { g.lineWidth = width; g.beginPath(); g.moveTo(at[0], at[1]); for (let i = 2; i < at.length; i += 2) g.lineTo(at[i], at[i + 1]); g.stroke(); }

// --- La Tormenta di Renne: the team comes down from the sky behind him, is all over the box when it opens, and gallops away, in the snow -----
const DEER = { w: 132, h: 116, steps: 4 }; // the cell of one, in units; the pictures of its gallop
const COAT = '#a0703c', FAR = '#6e4a26', HOOF = '#2c1b0e', PALE = '#efe2c8', HORN = '#e6d3a4';
// The four legs at each step of the gallop: [hip x, the angle of the thigh, the angle of the shin on it], degrees from straight down, forward positive.
const GALLOP = [
  [[38, 50, -70], [44, 35, -80], [74, -40, 75], [80, -55, 60]], // gathered under him
  [[38, 10, -30], [44, -10, -20], [74, 20, 30], [80, 5, 40]],
  [[38, -55, -10], [44, -65, 0], [74, 60, 10], [80, 70, 0]],    // stretched
  [[38, -20, -45], [44, -35, -30], [74, 25, 55], [80, 40, 45]],
];
function paintDeer(g, step, lead) { // the second row: the one with the red nose
  const rad = Math.PI / 180;
  GALLOP[step].forEach(([hip, thigh, shin], i) => { // legs, behind the body
    const kx = hip + 20 * Math.sin(thigh * rad), ky = 44 - 20 * Math.cos(thigh * rad), fx = kx + 20 * Math.sin((thigh + shin) * rad), fy = ky - 20 * Math.cos((thigh + shin) * rad);
    g.strokeStyle = i % 2 ? COAT : FAR; line(g, 6, hip, 44, kx, ky, fx, fy);
    g.strokeStyle = HOOF; line(g, 6.5, fx, fy, fx + 0.1, fy - 2.5);
  });
  g.fillStyle = PALE; oval(g, 27, 56, 6, 4, 0.5); // tail
  g.fillStyle = COAT; oval(g, 60, 50, 32, 15);
  g.strokeStyle = COAT; line(g, 15, 82, 54, 100, 76); // neck
  g.fillStyle = PALE; oval(g, 84, 45, 9, 12, -0.3); // the fur of the chest
  g.fillStyle = COAT; oval(g, 108, 80, 13, 8, -0.15); // head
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
const ROW = [22, 56, 4, 64, 36], LATE = [0, 1, 0, 1, 0], BACK_FIRST = [3, 1, 4, 0, 2]; // units over the floor each gallops at; ticks after the box opens it gets there; the order they are drawn in: the higher are farther
const DIVE = 12, SPEED = 26, FALL = 30; // ticks it takes to come down; units a tick forward, and down
const FLAKES = 12, GUST = 620, STORM = 26; // snow: how many, units it blows over; ticks from when the box opens to the end
function tormenta(ctx, t, tick) {
  deer ??= sheetOf(DEER.w, DEER.h, DEER.steps, 2, paintDeer);
  const much = Math.min(part((t + DIVE + 1) / 3), part((STORM - t) / 6));
  ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.8 * much;
  for (let i = 0; i < FLAKES; i++) { // the wind has it: short strokes, all one way
    const x = (noise(i) * GUST + tick * (18 + 12 * noise(i + 31))) % GUST, y = 24 + 190 * noise(i + 57) + 8 * Math.sin(tick * 0.5 + i);
    ctx.fillRect(x - 80, -y, 12 + 16 * noise(i + 9), 2.6);
  }
  ctx.globalAlpha = much;
  for (let j = 0; j < TEAM; j++) {
    const i = BACK_FIRST[j], since = t - LATE[i], up = since < 0 ? ROW[i] - FALL * since : ROW[i] + 4 * Math.abs(Math.sin(since * 0.9 + i));
    put(ctx, deer, DEER.w, DEER.h, (t + DIVE + 2 * i) % DEER.steps, i === TEAM - 1 ? 1 : 0, FIRST + GAP * i + SPEED * since, up);
  }
}

// By the move: what draws it, and the ticks it is seen for, before its box opens and after.
const DRAWN = { tormenta: { draw: tormenta, before: DIVE, after: STORM } };

// Over the bodies. `view`: that of the stage.
export function drawSupers(ctx, view, state) {
  for (const f of state.fighters) {
    const made = f.action === 'attack' ? DRAWN[f.moveId] : undefined;
    if (!made) continue;
    const t = f.actionTick - getMove(f).startup - state.freeze, k = view.scale; // the game stands still before it, at its tick 0: those ticks are counted too
    if (t < -made.before || t >= made.after) continue;
    ctx.save();
    ctx.transform(k * f.facing, 0, 0, k, view.offX + f.x * k, view.offY + STAGE.FLOOR_Y * k); // from here on: units from the floor under him, x the way he looks, y down
    made.draw(ctx, t, state.tick);
    ctx.restore();
  }
}
