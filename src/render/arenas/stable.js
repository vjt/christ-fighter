import { T } from '../../data/strings.js';
import { dice } from '../dice.js';
import { gradient, glow, ridge, straw, wood } from './brushes.js';
import { BACK, FAR } from './stage.js';

// The stable at night, seen from inside: painted here, no picture. Coordinates are view units with y down (arenas/stage.js).
const BEAM = [112, 142], CORD = 54; // the lanterns hang from the beam, on a cord so long
const FONT = 'Georgia, "Times New Roman", serif';

// What stands where. `openings`: between the plank walls; `posts`: [x, the sides its braces go to]; `spread`: how far the hills go on behind the walls,
// `houses`: [the first, how many], `palms`: [x, height], `twinkle`: [from, how wide, how many]; the comet and the stars are in the sky, that goes with the camera.
// Two openings, a lantern in each, and the manger before the post in the middle.
const PLAN = {
  W: 1600, openings: [[196, 772], [828, 1404]], posts: [[168, [1]], [800, [-1, 1]], [1432, [-1]]], lamps: [400, 1200], manger: 800, comet: 970, spread: 250,
  houses: [36, 53], palms: [[120, 58], [262, 74], [286, 52], [716, 66], [905, 60], [1066, 74], [1092, 52], [1330, 66], [1470, 56]], twinkle: [200, 1200, 20],
};

function paintNight(g, b, rnd, { W, comet }) {
  g.fillStyle = gradient(g, 0, 60, 0, FAR, [[0, '#050a1f'], [0.55, '#111f48'], [1, '#33406f']]);
  g.fillRect(b.l, b.t, b.r - b.l, FAR - b.t);
  for (let i = 0; i < (150 * W) / 960; i++) {
    const x = b.l + rnd() * (b.r - b.l), y = BEAM[1] + rnd() * rnd() * 190;
    g.fillStyle = `rgba(255, 250, 230, ${0.15 + 0.6 * rnd()})`;
    g.beginPath(); g.arc(x, y, 0.4 + rnd() * rnd() * 1.3, 0, Math.PI * 2); g.fill();
  }
  // the comet: a head, and a long tail up to the left
  g.save();
  g.translate(comet, 188); g.rotate(0.24);
  for (const [len, half, a] of [[230, 15, 0.10], [180, 8, 0.18], [120, 3.5, 0.4]]) {
    g.fillStyle = gradient(g, 0, 0, -len, 0, [[0, `rgba(255, 236, 176, ${a})`], [1, 'rgba(255, 236, 176, 0)']]);
    g.beginPath(); g.moveTo(4, 0); g.quadraticCurveTo(-len * 0.4, -half, -len, -half * 1.6);
    g.lineTo(-len, half * 0.8); g.quadraticCurveTo(-len * 0.4, half, 4, 0); g.fill();
  }
  glow(g, 0, 0, 34, [[0, 'rgba(255, 246, 214, 0.95)'], [0.12, 'rgba(255, 232, 160, 0.6)'], [1, 'rgba(255, 220, 140, 0)']]);
  g.restore();
}


function ridgeRow(g, { openings, spread }, base, amp, seed, color) {
  const from = openings[0][0] - spread, to = openings.at(-1)[1] + spread;
  g.fillStyle = color; g.beginPath(); g.moveTo(from, FAR + 2);
  for (let x = from; x <= to; x += 6) g.lineTo(x, ridge(base, amp, seed, x));
  g.lineTo(to, FAR + 2); g.fill();
}

// Two rows of hills, and a village on the nearer one.
function paintHills(g, b, rnd, plan) {
  ridgeRow(g, plan, 352, 46, 1.2, '#26315c');
  ridgeRow(g, plan, 372, 40, 4.1, '#1a2347');
  const [first, many] = plan.houses;
  for (let i = 0; i < many; i++) {
    const x = first + i * 29 + rnd() * 12, w = 15 + rnd() * 15, h = 11 + rnd() * 15, y = ridge(372, 40, 4.1, x) + 5;
    g.fillStyle = i % 2 ? '#141b39' : '#182142';
    g.fillRect(x, y - h, w, h + 8);
    if (rnd() > 0.55) { g.beginPath(); g.arc(x + w / 2, y - h, w * 0.36, Math.PI, 0); g.fill(); }
    if (rnd() > 0.35) { g.fillStyle = `rgba(255, 196, 92, ${0.5 + 0.4 * rnd()})`; g.fillRect(x + w * (0.25 + 0.4 * rnd()), y - h * 0.62, 2.6, 3.8); }
  }
}

// The nearest hill, with its palms.
function paintPalms(g, b, rnd, plan) {
  ridgeRow(g, plan, 392, 26, 2.6, '#0e1430');
  for (const [x, h] of plan.palms) {
    g.strokeStyle = '#0a0f26'; g.lineCap = 'round'; g.lineWidth = 3.4;
    g.beginPath(); g.moveTo(x, FAR); g.quadraticCurveTo(x + 5, FAR - h * 0.5, x + 2, FAR - h); g.stroke();
    g.lineWidth = 2.4;
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 8) * Math.PI, r = 21 + 5 * rnd();
      g.beginPath(); g.moveTo(x + 2, FAR - h);
      g.quadraticCurveTo(x + 2 + Math.cos(a) * r * 0.7, FAR - h + Math.sin(a) * r * 0.8 - 5, x + 2 + Math.cos(a) * r, FAR - h + Math.sin(a) * r * 0.35 + 9);
      g.stroke();
    }
  }
}


function paintStable(g, b, rnd, { openings, posts }) {
  const WALL = [74, 52, 34], POST = [104, 72, 44];
  const ends = [b.l, ...openings.flat(), b.r];
  for (let i = 0; i < ends.length; i += 2) { // the planks between one opening and the next
    const [from, to] = [ends[i], ends[i + 1]];
    for (let x = Math.floor(from / 34) * 34; x < to; x += 34) {
      const l = Math.max(x, from), r = Math.min(x + 33, to), k = 0.7 + 0.4 * rnd();
      if (r > l) wood(g, rnd, l, b.t, r - l, FAR - b.t, WALL.map((v) => v * k), 'y');
      g.fillStyle = 'rgba(0, 0, 0, 0.65)'; g.fillRect(r, b.t, 1, FAR - b.t);
    }
  }
  // under the roof
  g.fillStyle = gradient(g, 0, b.t, 0, BEAM[0], [[0, '#0a0705'], [1, '#1c120a']]);
  g.fillRect(b.l, b.t, b.r - b.l, BEAM[0] - b.t);
  for (let x = Math.floor(b.l / 88) * 88; x < b.r; x += 88) wood(g, rnd, x, b.t, 20, BEAM[0] - b.t, [58, 40, 25], 'y');
  for (const [x, braces] of posts) {
    wood(g, rnd, x - 17, BEAM[1] - 6, 34, FAR + 12 - BEAM[1], POST, 'y');
    g.fillStyle = 'rgba(0, 0, 0, 0.4)'; g.beginPath(); g.ellipse(x, FAR + 7, 30, 6, 0, 0, Math.PI * 2); g.fill();
    for (const s of braces) { // to the beam
      g.save(); g.translate(x + s * 14, BEAM[1] + 62); g.rotate(-s * Math.PI / 4);
      wood(g, rnd, s > 0 ? 0 : -86, -7, 86, 14, POST, 'x'); g.restore();
    }
  }
  wood(g, rnd, b.l, BEAM[0], b.r - b.l, BEAM[1] - BEAM[0], [120, 84, 52], 'x');
  g.fillStyle = gradient(g, 0, BEAM[1], 0, BEAM[1] + 16, [[0, 'rgba(0, 0, 0, 0.55)'], [1, 'rgba(0, 0, 0, 0)']]);
  g.fillRect(b.l, BEAM[1], b.r - b.l, 16);
  straw(g, rnd, b.l, BEAM[0] - 5, 220, b.r - b.l, 6, 0.55); // thatch over the beam
}

function paintFloor(g, b, rnd, { W }) {
  g.fillStyle = gradient(g, 0, FAR, 0, b.b, [[0, '#2b1d12'], [0.3, '#4a3320'], [1, '#22160d']]);
  g.fillRect(b.l, FAR, b.r - b.l, b.b - FAR);
  g.fillStyle = gradient(g, 0, FAR, 0, FAR + 14, [[0, 'rgba(0, 0, 0, 0.6)'], [1, 'rgba(0, 0, 0, 0)']]);
  g.fillRect(b.l, FAR, b.r - b.l, 14);
  for (let i = 0; i < (900 * W) / 960; i++) { // earth and pebbles
    const y = FAR + (b.b - FAR) * rnd(), near = (y - FAR) / (b.b - FAR);
    g.fillStyle = rnd() > 0.5 ? `rgba(0, 0, 0, ${0.08 + 0.16 * rnd()})` : `rgba(196, 150, 100, ${0.04 + 0.1 * rnd()})`;
    g.beginPath(); g.ellipse(b.l + (b.r - b.l) * rnd(), y, 1 + 5 * near * rnd() + 1, 0.6 + 1.5 * near * rnd(), 0, 0, Math.PI * 2); g.fill();
  }
  const wide = b.r - b.l;
  straw(g, rnd, b.l, FAR + 6, Math.round(wide * 0.22), wide, 46, 0.6);
  straw(g, rnd, b.l, 446, Math.round(wide * 0.2), wide, b.b - 446, 0.75);
}

function paintManger(g, rnd, at) {
  const x = at - 60, y = 352, w = 120, h = 34;
  g.fillStyle = 'rgba(0, 0, 0, 0.45)'; g.beginPath(); g.ellipse(at, FAR + 9, 78, 8, 0, 0, Math.PI * 2); g.fill();
  for (const s of [-1, 1]) { // crossed legs
    for (const d of [-1, 1]) {
      g.save(); g.translate(at + s * 40, y + h + 4); g.rotate(d * 0.5);
      wood(g, rnd, -4, -12, 8, 34, [92, 62, 38], 'y'); g.restore();
    }
  }
  straw(g, rnd, x + 2, y - 9, 150, w - 18, 14, 0.8);
  for (let i = 0; i < 3; i++) wood(g, rnd, x - 3 * (2 - i), y + i * (h / 3), w + 6 * (2 - i), h / 3 - 1, [112, 77, 47], 'x');
  g.save(); g.translate(at, y + 15); g.rotate(-0.05);
  wood(g, rnd, -37, -9, 74, 18, [190, 160, 112], 'x');
  g.fillStyle = '#2a1608'; g.font = `700 9.5px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(T.mangerSign, 0, 0.5); g.restore();
}

// A lantern, from the hook it hangs on.
function paintLamp(g) {
  const x = 0, y = CORD;
  g.strokeStyle = '#15100b'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y - 19); g.stroke();
  g.beginPath(); g.arc(x, y - 14, 6, Math.PI, 0); g.stroke();
  g.fillStyle = '#1d150d'; g.beginPath(); g.moveTo(x - 10, y - 9); g.lineTo(x + 10, y - 9); g.lineTo(x + 5, y - 15); g.lineTo(x - 5, y - 15); g.fill();
  g.fillStyle = gradient(g, 0, y - 9, 0, y + 11, [[0, '#ffcf6e'], [0.6, '#ffe9b0'], [1, '#e08a2c']]); g.fillRect(x - 8, y - 9, 16, 20);
  g.fillStyle = '#1d150d'; g.fillRect(x - 10, y + 11, 20, 4);
  for (const d of [-8, -0.8, 7]) g.fillRect(x + d, y - 9, 1.6, 20);
}

// A few stars come and go.
const STARS = Array.from({ length: PLAN.twinkle[2] }, (_, i) => { const r = dice(i + 50); return { x: PLAN.twinkle[0] + PLAN.twinkle[1] * r(), y: 160 + 90 * r(), at: 6 * r() }; });
function twinkle(ctx, t) {
  ctx.fillStyle = '#fff8e0';
  for (const s of STARS) { ctx.globalAlpha = 0.45 + 0.4 * Math.sin(t / 23 + s.at); ctx.fillRect(s.x - 0.8, s.y - 0.8, 1.6, 1.6); }
}

// Sky, hills and palms are seen through the openings, between the beam and the floor: no more of them is painted.
const out = { through: [PLAN.openings[0][0], PLAN.openings.at(-1)[1]], box: [null, BEAM[0], null, FAR + 2] };
const planned = (paint) => (g, b, rnd) => paint(g, b, rnd, PLAN);
// Where the stable is wood, with room to spare: the roof and the beam with its shadow; then, under them, each wall with its post and the braces (66 to the side of the post,
// down to 209), and in the middle the manger too (80 to each side). Between them it is open.
const UNDER = BEAM[1] + 20, [LEFT, MID, RIGHT] = PLAN.posts.map(([x]) => x);
const WOOD = [[null, null, null, UNDER], [null, UNDER, LEFT + 94, null], [MID - 94, UNDER, MID + 94, null], [RIGHT - 94, UNDER, null, null]];

export default {
  id: 'stable', music: 'stable',
  planes: [
    { id: 'sky', far: 1, clear: false, seed: 1228, ...out, paint: planned(paintNight), alive: twinkle },
    { id: 'hills', far: 0.8, clear: true, seed: 1230, ...out, parts: [[null, 296, null, null]], paint: planned(paintHills) }, // the highest hill is at 306, the highest roof at 300
    { id: 'palms', far: 0.6, clear: true, seed: 1230, ...out, parts: [[null, 292, null, null]], paint: planned(paintPalms) }, // the highest leaf is at 295
    { id: 'floor', far: null, clear: false, seed: 1230, paint: planned(paintFloor) },
    { id: 'stable', far: BACK, clear: true, seed: 1231, box: [null, null, null, FAR + 24], parts: WOOD, paint: (g, b, rnd) => { paintStable(g, b, rnd, PLAN); paintManger(g, rnd, PLAN.manger); } },
  ],
  lamps: PLAN.lamps.map((x) => ({ hook: [x, BEAM[1]], cord: CORD })),
  lamp: { color: 0xffaa50, glow: [[0, 'rgba(255, 190, 96, 0.55)'], [0.25, 'rgba(255, 160, 70, 0.24)'], [1, 'rgba(255, 140, 50, 0)']], reach: 330, steady: 0.8, waves: [[0.08, 7], [0.06, 2.7]], box: [-11, -1, 11, 70], paint: paintLamp },
  night: { sky: 0x8fa6d8, bounce: 0.35 },
};
