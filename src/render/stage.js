import { T } from '../data/strings.js';
import { STAGE } from '../sim/constants.js';
import { createSlide, floorShift } from './camera.js';
import { dice } from './dice.js';

// The stable at night, seen from inside. Coordinates are view
// units with y down: 960x540 in the middle of the screen, more at the sides or above and below.
const FAR = 396;      // where the floor begins; the fighters stand at STAGE.FLOOR_Y, nearer to us
export const WALL = STAGE.FLOOR_Y - FAR; // units over the line of the fighters
const BEAM = [112, 142], LAMP_Y = 196;

// What stands where. `openings`: between the plank walls; `posts`: [x, the sides its braces go to]; `spread`: how far the hills go on behind the walls,
// `houses`: [the first, how many], `palms`: [x, height], `twinkle`: [from, how wide, how many]; the comet and the stars are in the sky, that goes with the camera.
const STABLE = {
  W: 960, openings: [[196, 764]], posts: [[168, [1]], [792, [-1]]], lamps: [480], manger: 480, comet: 650, spread: 90,
  houses: [236, 17], palms: [[262, 74], [286, 52], [716, 66]], twinkle: [230, 500, 9],
};
// The same stable, wider: two openings, a lantern in each, and the manger before the post in the middle.
export const WIDE_STABLE = {
  W: 1600, openings: [[196, 772], [828, 1404]], posts: [[168, [1]], [800, [-1, 1]], [1432, [-1]]], lamps: [400, 1200], manger: 800, comet: 970, spread: 250,
  houses: [36, 53], palms: [[120, 58], [262, 74], [286, 52], [716, 66], [905, 60], [1066, 74], [1092, 52], [1330, 66], [1470, 56]], twinkle: [200, 1200, 20],
};
const MARGIN = 12;    // units painted beyond the screen, for the shake
const SHARP = 2;      // pixels to a unit, at most: it is all behind the fighters, soft and dark, and a large sharp screen would ask for four, 154 MB of them
const FONT = 'Georgia, "Times New Roman", serif';

const gradient = (g, x0, y0, x1, y1, stops) => {
  const f = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([at, c]) => f.addColorStop(at, c));
  return f;
};
const glow = (g, x, y, r, stops) => {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([at, c]) => f.addColorStop(at, c));
  g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r);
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

const ridge = (base, amp, seed, x) => base - amp * (0.5 + 0.3 * Math.sin(x / 97 + seed) + 0.2 * Math.sin(x / 41 + seed * 2.3));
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

// One piece of wood from (x, y): base colour, a rounded light across it, grain along it, a few knots.
function wood(g, rnd, x, y, w, h, tone, along) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  const [r, gr, b] = tone;
  const c = (k) => `rgb(${Math.round(r * k)}, ${Math.round(gr * k)}, ${Math.round(b * k)})`;
  g.fillStyle = along === 'y' ? gradient(g, x, 0, x + w, 0, [[0, c(0.55)], [0.35, c(1.12)], [0.7, c(0.9)], [1, c(0.45)]])
    : gradient(g, 0, y, 0, y + h, [[0, c(1.15)], [0.5, c(0.9)], [1, c(0.42)]]);
  g.fillRect(x, y, w, h);
  const long = along === 'y' ? h : w, wide = along === 'y' ? w : h;
  for (let i = 0; i < wide * 0.9; i++) {
    const p = rnd() * wide, from = rnd() * long * 0.7, len = long * (0.15 + 0.5 * rnd()), bend = (rnd() - 0.5) * 5;
    g.strokeStyle = rnd() > 0.35 ? `rgba(0, 0, 0, ${0.08 + 0.2 * rnd()})` : `rgba(255, 214, 160, ${0.03 + 0.07 * rnd()})`;
    g.lineWidth = 0.4 + rnd();
    g.beginPath();
    if (along === 'y') { g.moveTo(x + p, y + from); g.quadraticCurveTo(x + p + bend, y + from + len / 2, x + p, y + from + len); }
    else { g.moveTo(x + from, y + p); g.quadraticCurveTo(x + from + len / 2, y + p + bend, x + from + len, y + p); }
    g.stroke();
  }
  for (let i = 0; i < long / 160; i++) {
    const kx = along === 'y' ? x + w * (0.25 + 0.5 * rnd()) : x + rnd() * w, ky = along === 'y' ? y + rnd() * h : y + h * (0.3 + 0.4 * rnd());
    g.fillStyle = 'rgba(0, 0, 0, 0.35)';
    g.beginPath(); g.ellipse(kx, ky, along === 'y' ? 2 : 4, along === 'y' ? 4 : 2, 0, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

function straw(g, rnd, x, y, n, w, h, bright = 1) {
  for (let i = 0; i < n; i++) {
    const sx = x + rnd() * w, sy = y + rnd() * h, a = (rnd() - 0.5) * 1.3, len = 6 + 16 * rnd(), v = bright * (0.55 + 0.45 * rnd());
    g.strokeStyle = `rgba(${Math.round(222 * v)}, ${Math.round(178 * v)}, ${Math.round(92 * v)}, ${0.35 + 0.5 * rnd()})`;
    g.lineWidth = 0.7 + rnd() * 0.9;
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len * 0.45); g.stroke();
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

function paintLamp(g, x) {
  const y = LAMP_Y;
  g.strokeStyle = '#15100b'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, BEAM[1]); g.lineTo(x, y - 19); g.stroke();
  g.beginPath(); g.arc(x, y - 14, 6, Math.PI, 0); g.stroke();
  g.fillStyle = '#1d150d'; g.beginPath(); g.moveTo(x - 10, y - 9); g.lineTo(x + 10, y - 9); g.lineTo(x + 5, y - 15); g.lineTo(x - 5, y - 15); g.fill();
  g.fillStyle = gradient(g, 0, y - 9, 0, y + 11, [[0, '#ffcf6e'], [0.6, '#ffe9b0'], [1, '#e08a2c']]); g.fillRect(x - 8, y - 9, 16, 20);
  g.fillStyle = '#1d150d'; g.fillRect(x - 10, y + 11, 20, 4);
  for (const d of [-8, -0.8, 7]) g.fillRect(x + d, y - 9, 1.6, 20);
}

// The corners go dark, so the eye stays on the fight.
function paintDark(g, b) {
  const f = g.createRadialGradient(480, 330, 190, 480, 330, 720);
  f.addColorStop(0, 'rgba(4, 3, 10, 0)'); f.addColorStop(1, 'rgba(4, 3, 10, 0.72)');
  g.fillStyle = f; g.fillRect(b.l, b.t, b.r - b.l, b.b - b.t);
}

// What stands still is painted once per screen size, one canvas for each distance. `far`: how much of the
// camera's way it goes; `box`: what it covers, in view units, without the room to move.
const PLANES = [
  { id: 'sky', far: 1, clear: false, paint: paintNight },
  { id: 'hills', far: 0.8, clear: true, paint: paintHills },
  { id: 'palms', far: 0.6, clear: true, paint: paintPalms },
  { id: 'floor', far: null, clear: false, paint: paintFloor }, // see floorShift
  { id: 'stable', far: floorShift(1, FAR), clear: true, paint: (g, b, rnd, plan) => { paintStable(g, b, rnd, plan); paintManger(g, rnd, plan.manger); for (const x of plan.lamps) paintLamp(g, x); } },
];

// `plan`: which stable. `camera`: `look(state)` is how far it is from the middle of the stage, `sights(view)` the views at the ends of its way.
export function createStage({ calm = () => false, plan = STABLE, camera = createSlide({ calm }) } = {}) {
  const canvas = () => document.createElement('canvas');
  const light = canvas(), dark = canvas();
  light.width = light.height = 256;
  glow(light.getContext('2d'), 128, 128, 128, [[0, 'rgba(255, 190, 96, 0.55)'], [0.25, 'rgba(255, 160, 70, 0.24)'], [1, 'rgba(255, 140, 50, 0)']]);
  const twinkle = Array.from({ length: plan.twinkle[2] }, (_, i) => { const r = dice(i + 50); return { x: plan.twinkle[0] + plan.twinkle[1] * r(), y: 160 + 90 * r(), at: 6 * r() }; });
  const planes = PLANES.map((p) => ({ ...p, cv: canvas(), box: null }));
  let key = null, all = null, still = null, at = 0; // `all`: what the screen shows at the full size, `still`: that view
  const range = ({ offX, offY, scale }, cssW, cssH) => {
    const l = -offX / scale - MARGIN, t = -offY / scale - MARGIN;
    return { l, t, r: l + cssW / scale + 2 * MARGIN, b: t + cssH / scale + 2 * MARGIN };
  };

  return {
    // paints everything that stands still, for this size of the screen
    resize(cssW, cssH, dpr, view) {
      const now = `${cssW} ${cssH} ${dpr}`;
      if (key === now || !view.scale) return; // a rotation reports its new size three times
      key = now;
      const k = Math.min(SHARP, view.scale * dpr);
      all = range(view, cssW, cssH); still = view;
      const seen = camera.sights(view).map((s) => ({ ...range(s.view, cssW, cssH), at: s.at }));
      const top = Math.min(...seen.map((s) => s.t)), low = Math.max(...seen.map((s) => s.b)), most = Math.max(...seen.map((s) => Math.abs(s.at)));
      const [from, to] = [plan.openings[0][0], plan.openings.at(-1)[1]];
      for (const p of planes) {
        const goes = p.far === null ? [floorShift(1, FAR), floorShift(1, low)] : [p.far]; // of the way of the camera
        let l = Math.min(...seen.flatMap((s) => goes.map((go) => s.l - s.at * go))), r = Math.max(...seen.flatMap((s) => goes.map((go) => s.r - s.at * go)));
        const outside = p.id === 'sky' || p.id === 'hills' || p.id === 'palms';
        if (outside) { l = Math.max(l, from - most * p.far) - MARGIN; r = Math.min(r, to + most * p.far) + MARGIN; }
        const b = outside ? { l, r, t: BEAM[0], b: FAR + 2 } : { l, r, t: p.id === 'floor' ? FAR : top, b: p.id === 'floor' ? Math.max(low, FAR + 1) : FAR + 24 };
        p.box = b;
        p.cv.width = Math.ceil((b.r - b.l) * k); p.cv.height = Math.ceil((b.b - b.t) * k);
        const g = p.cv.getContext('2d', { alpha: p.clear });
        g.setTransform(k, 0, 0, k, -b.l * k, -b.t * k);
        p.paint(g, b, dice(1225 + p.id.length), plan);
      }
      dark.width = 192; dark.height = 108; // smooth: it can be small
      const g = dark.getContext('2d');
      g.setTransform(dark.width / (all.r - all.l), 0, 0, dark.height / (all.b - all.t), (-all.l * dark.width) / (all.r - all.l), (-all.t * dark.height) / (all.b - all.t));
      paintDark(g, all);
    },
    // where the lanterns hang now, in view units
    lamps: () => plan.lamps.map((x) => ({ x: x + floorShift(at, FAR), y: LAMP_Y })),
    // `scene` is the view with the shake in it
    draw(ctx, scene, state) {
      if (!key) return;
      at = camera.look(state);
      const k = scene.scale, t = calm() ? 0 : state.tick;
      ctx.save();
      ctx.translate(scene.offX, scene.offY); ctx.scale(k, k); // from here on, view units
      for (const p of planes) {
        const { l, r, t: top, b } = p.box;
        ctx.save();
        if (p.far === null) ctx.transform(1, 0, -floorShift(at, STAGE.FLOOR_Y - 1), 1, floorShift(at, 0), 0);
        else ctx.translate(at * p.far, 0);
        ctx.drawImage(p.cv, l, top, r - l, b - top);
        if (p.id === 'sky') {
          ctx.fillStyle = '#fff8e0';
          for (const s of twinkle) { ctx.globalAlpha = 0.45 + 0.4 * Math.sin(t / 23 + s.at); ctx.fillRect(s.x - 0.8, s.y - 0.8, 1.6, 1.6); }
        }
        ctx.restore();
      }
      const of = still.scale / k; // the dark is of the screen: it neither pans nor gets smaller
      ctx.drawImage(dark, (still.offX - scene.offX) / k + all.l * of, (still.offY - scene.offY) / k + all.t * of, (all.r - all.l) * of, (all.b - all.t) * of);
      const r = 330;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.8 + 0.08 * Math.sin(t / 7) + 0.06 * Math.sin(t / 2.7);
      for (const { x, y } of this.lamps()) ctx.drawImage(light, x - r, y - r, 2 * r, 2 * r);
      ctx.restore();
    },
  };
}
