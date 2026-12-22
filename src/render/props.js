import { getChar } from '../data/roster.js';
import { T as WORDS } from '../data/strings.js';
import { dice } from './dice.js';
import { pieceMatrix } from './skin-cutout.js';
import { worldToScreen } from './view.js';

// The things that fly, a parcel for Babbo Natale, a fish for Gesù, a hammer for San Giuseppe; the ones that lie on
// the floor; and the tools he holds. Painted once each on a small canvas;
// the parcel of the finisher is the same one, larger.
const S = 200; // the side of the box in the picture of a parcel, in pixels
const EDGE = 70; // room around it for the lid and the bow

function canvas(w, h, paint) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  paint(cv.getContext('2d'));
  return cv;
}
const shades = (g, x0, y0, x1, y1, stops) => {
  const f = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([at, c]) => f.addColorStop(at, c));
  return f;
};

function paintParcel(g, color) {
  const light = [[0, 'rgba(255, 255, 255, 0.28)'], [0.45, 'rgba(255, 255, 255, 0)'], [1, 'rgba(0, 0, 0, 0.45)']];
  const gold = (x0, y0, x1, y1) => shades(g, x0, y0, x1, y1, [[0, '#8a5a12'], [0.3, '#ffe69a'], [0.55, '#e0a93a'], [1, '#7d4f0e']]);
  const face = (x, y, w, h) => {
    g.fillStyle = color; g.fillRect(x, y, w, h);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = 'rgba(255, 255, 255, 0.5)'; // the paper has stars on it
    for (let i = 0; i < 40; i++) {
      const cx = x + ((i * 47) % w), cy = y + ((i * 83) % h);
      g.beginPath();
      for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5, r = k % 2 ? 2.4 : 6; g.lineTo(cx + r * Math.sin(a), cy - r * Math.cos(a)); }
      g.fill();
    }
    g.restore();
    g.fillStyle = shades(g, x, y, x + w, y + h, light); g.fillRect(x, y, w, h);
  };
  const x = EDGE, y = EDGE;
  face(x, y, S, S);
  g.fillStyle = shades(g, 0, y + 48, 0, y + 72, [[0, 'rgba(0, 0, 0, 0.5)'], [1, 'rgba(0, 0, 0, 0)']]); g.fillRect(x, y + 48, S, 24);
  face(x - 8, y, S + 16, 50); // the lid
  g.fillStyle = gold(x + S / 2 - 17, 0, x + S / 2 + 17, 0); g.fillRect(x + S / 2 - 17, y, 34, S);
  g.fillStyle = gold(0, y + 112, 0, y + 142); g.fillRect(x, y + 112, S, 30);
  // the bow: two tails, two loops, a knot
  const cx = x + S / 2, cy = y - 4;
  for (const d of [-1, 1]) {
    g.fillStyle = gold(cx, cy, cx + d * 60, cy + 40);
    g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + d * 30, cy + 6, cx + d * 52, cy + 46); g.lineTo(cx + d * 34, cy + 40); g.lineTo(cx + d * 24, cy + 54); g.quadraticCurveTo(cx + d * 14, cy + 20, cx, cy); g.fill();
    g.fillStyle = gold(cx, cy - 50, cx + d * 80, cy + 10);
    g.beginPath(); g.moveTo(cx, cy); g.bezierCurveTo(cx + d * 24, cy - 62, cx + d * 96, cy - 66, cx + d * 82, cy - 16); g.bezierCurveTo(cx + d * 74, cy + 8, cx + d * 30, cy + 8, cx, cy); g.fill();
    g.fillStyle = 'rgba(70, 38, 0, 0.55)';
    g.beginPath(); g.moveTo(cx + d * 14, cy - 5); g.bezierCurveTo(cx + d * 32, cy - 40, cx + d * 74, cy - 46, cx + d * 66, cy - 16); g.bezierCurveTo(cx + d * 58, cy - 2, cx + d * 30, cy, cx + d * 14, cy - 5); g.fill();
  }
  g.fillStyle = gold(cx - 14, cy - 14, cx + 14, cy + 14); g.beginPath(); g.ellipse(cx, cy, 16, 14, 0, 0, Math.PI * 2); g.fill();
}

const FISH = { w: 300, h: 170 }; // nose at the right
function paintFish(g) {
  const fin = (...pts) => {
    g.fillStyle = shades(g, 0, 20, 0, 150, [[0, '#3f5f78'], [1, '#a9c2cf']]);
    g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 4) g.quadraticCurveTo(...pts.slice(i, i + 4)); g.fill();
    g.strokeStyle = 'rgba(20, 40, 55, 0.35)'; g.lineWidth = 2; g.stroke();
  };
  fin(62, 85, 30, 50, 4, 18, 22, 60, 16, 85, 22, 112, 4, 152, 30, 120, 62, 85); // tail
  fin(116, 46, 140, 6, 196, 14, 190, 34, 196, 48, 156, 40, 116, 46); // back
  fin(140, 126, 150, 158, 178, 160, 176, 140, 184, 122, 160, 128, 140, 126); // belly
  const body = () => { g.beginPath(); g.moveTo(52, 85); g.bezierCurveTo(100, 24, 220, 12, 290, 82); g.bezierCurveTo(226, 154, 100, 148, 52, 85); g.closePath(); };
  body(); g.fillStyle = shades(g, 0, 32, 0, 140, [[0, '#2f4d66'], [0.35, '#7fa3b8'], [0.6, '#dfeaf0'], [1, '#9fb3bd']]); g.fill();
  g.save(); body(); g.clip();
  g.lineWidth = 1.6;
  for (let row = 0; row < 10; row++) {
    for (let i = 0; i < 14; i++) {
      const x = 64 + i * 12 + (row % 2) * 6, y = 34 + row * 11;
      g.strokeStyle = 'rgba(20, 45, 65, 0.3)'; g.beginPath(); g.arc(x, y, 7, -1.2, 1.2); g.stroke();
      g.strokeStyle = 'rgba(255, 255, 255, 0.3)'; g.beginPath(); g.arc(x - 1.6, y, 7, -1, 0.4); g.stroke();
    }
  }
  g.fillStyle = 'rgba(255, 255, 255, 0.35)'; g.beginPath(); g.ellipse(170, 62, 90, 9, -0.03, 0, Math.PI * 2); g.fill();
  g.restore();
  g.strokeStyle = 'rgba(15, 35, 50, 0.6)'; g.lineWidth = 3; g.beginPath(); g.arc(214, 86, 30, -1.05, 1.05); g.stroke(); // gill
  g.beginPath(); g.moveTo(288, 88); g.quadraticCurveTo(276, 96, 264, 94); g.stroke(); // mouth
  g.fillStyle = '#f4e7a8'; g.beginPath(); g.arc(258, 70, 10, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#10151a'; g.beginPath(); g.arc(260, 70, 6, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(262, 67, 2, 0, Math.PI * 2); g.fill();
}

// The tools of the carpenter. Each lies along +x, held at (0, 0); `T` pixels to a rig unit. What it hits with is
// below: turned up, that is in front of him.
const T = 5;
const WOOD = [[0, '#6f4a22'], [0.3, '#c98f4e'], [0.6, '#a56c33'], [1, '#4d3014']], STEEL = [[0, '#f2f6f8'], [0.35, '#aab4bb'], [1, '#4a535a']];
function timber(g, x, y, w, h, r, tones = WOOD) {
  g.fillStyle = shades(g, 0, y, 0, y + h, tones); g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  g.save(); g.clip(); g.strokeStyle = 'rgba(50, 26, 6, 0.4)'; g.lineWidth = 0.35;
  for (let i = 1; i < 6; i++) { const v = y + (h * i) / 6; g.beginPath(); g.moveTo(x, v); g.bezierCurveTo(x + w * 0.3, v - 0.8, x + w * 0.6, v + 0.9, x + w, v - 0.2); g.stroke(); }
  g.restore();
}
function edge(g) { g.strokeStyle = 'rgba(20, 14, 8, 0.75)'; g.lineWidth = 0.5; g.stroke(); }
const TOOLS = {
  hammer: { box: [-9, -14, 51, 30], paint(g) {
    timber(g, -8, -2.2, 46, 4.4, 2);
    g.fillStyle = shades(g, 29, 0, 41, 0, STEEL);
    g.beginPath(); g.moveTo(30.5, 4); g.lineTo(30.5, -3); // the eye, with the handle in it
    g.bezierCurveTo(30, -8, 27, -11.5, 21, -12.5); g.bezierCurveTo(28, -14, 37, -12, 38.5, -3); // the claw, bent back over the handle
    g.lineTo(38.5, 4); g.closePath(); g.fill(); edge(g);
    g.beginPath(); g.moveTo(32, 3.5); g.lineTo(32, 7); g.lineTo(29, 8); g.lineTo(29, 14); g.lineTo(40, 14); g.lineTo(40, 8); g.lineTo(37, 7); g.lineTo(37, 3.5); g.closePath(); g.fill(); edge(g); // the neck and the face
    g.fillStyle = 'rgba(255, 255, 255, 0.55)'; g.fillRect(31, 8.6, 1.6, 4.8);
  } },
  saw: { box: [-9, -9, 76, 20], paint(g) {
    g.fillStyle = shades(g, 0, -4, 0, 8, STEEL);
    g.beginPath(); g.moveTo(8, -5); g.lineTo(64, -3); g.lineTo(64, 1);
    for (let x = 64; x > 10; x -= 3) { g.lineTo(x - 1.5, 7.5 - (x - 8) * 0.075); g.lineTo(x - 3, 5.2 - (x - 8) * 0.075); }
    g.closePath(); g.fill(); edge(g);
    timber(g, -8, -6, 18, 13, 5);
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.roundRect(-3.5, -2.6, 7.5, 5.6, 2.5); g.fill(); g.globalCompositeOperation = 'source-over';
  } },
  plane: { box: [-20, -16, 60, 28], paint(g) {
    g.fillStyle = shades(g, 0, -14, 0, 0, STEEL); // the iron, leaning back out of the mouth
    g.beginPath(); g.moveTo(10, 2); g.lineTo(3, -15); g.lineTo(7, -15.6); g.lineTo(15, 2); g.closePath(); g.fill(); edge(g);
    timber(g, -18, -1, 56, 10, 1.6); g.beginPath(); g.roundRect(-18, -1, 56, 10, 1.6); edge(g);
    timber(g, 24, -8, 6, 8, 2.5); timber(g, -13, -9, 6, 9, 2.5); // the two grips
    g.fillStyle = shades(g, 0, 8, 0, 10.6, STEEL); g.fillRect(-18, 8.4, 56, 2);
  } },
  nail: { box: [-3, -7, 34, 14], paint(g) { // held at the head, the point at the right
    g.fillStyle = shades(g, 0, -2, 0, 2, STEEL); g.beginPath(); g.moveTo(1, -1.7); g.lineTo(23, -1.5); g.lineTo(30, 0); g.lineTo(23, 1.5); g.lineTo(1, 1.7); g.closePath(); g.fill(); edge(g);
    g.fillStyle = shades(g, 0, -6, 0, 6, STEEL); g.beginPath(); g.roundRect(-2, -6, 3.4, 12, 1.2); g.fill(); edge(g);
  } },
};
const tool = (name) => picture(name, () => {
  const { box: [x, y, w, h], paint } = TOOLS[name];
  return canvas(w * T, h * T, (g) => { g.scale(T, T); g.translate(-x, -y); paint(g); });
});
// A tool with the grip at a point of the screen; `k` screen pixels to a rig unit, `dir` 1 or -1.
function putTool(ctx, name, { sx, sy }, k, dir, angle) {
  const { box: [x, y, w, h] } = TOOLS[name];
  ctx.save();
  ctx.translate(sx, sy); ctx.scale(dir * k, k); ctx.rotate(angle);
  ctx.drawImage(tool(name), x, y, w, h);
  ctx.restore();
}

// How a tool is held in each pose: degrees from the forearm, up for a hand that points forward.
export const GRIP = { idle: 45, tap: 44, bash: 39, hook: 49, drop: 47, slide: 38.8, sawUp: 9 };
export const HELD = ['hammer', 'saw', 'plane'];
// The forearm that holds it, and the angle of the tool, from the way he faces.
export function held(segs, pose) {
  const arm = segs.find((s) => s.id === 'armF_l');
  return { arm, a: Math.atan2(arm.y2 - arm.y1, arm.x2 - arm.x1) + (GRIP[pose] * Math.PI) / 180 };
}
// The point of the tool in the hand that is furthest forward, in the units of the bones.
export function tipOfTool(segs, { prop, pose }, scale) {
  const { arm, a } = held(segs, pose), { box: [x, y, w, h] } = TOOLS[prop], cos = Math.cos(a), sin = Math.sin(a);
  const corners = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]; // y down, as it is painted
  return corners.map(([u, v]) => ({ x: arm.x2 + scale * (u * cos + v * sin), y: arm.y2 + scale * (u * sin - v * cos) })).sort((p, q) => q.x - p.x)[0];
}
// The tool of a move, in the near hand; it turns with the forearm. `scale` is the fighter's size against the rig.
export function drawHeld(ctx, frame, segs, { prop, pose }, scale) {
  const { arm, a } = held(segs, pose), { box: [x, y, w, h] } = TOOLS[prop];
  const seg = { x1: arm.x2, y1: arm.y2, x2: arm.x2 + scale * Math.cos(a), y2: arm.y2 + scale * Math.sin(a) };
  ctx.save();
  ctx.transform(...pieceMatrix({ ax: 0, ay: 0, len: 1 }, seg, frame, scale));
  ctx.drawImage(tool(prop), x, y, w, h);
  ctx.restore();
}

// The cross of In Croce, in units, y up from the floor: the height of the beam and of the top, how far the beam goes `past` the hands,
// how high the feet; it is `below` the floor for as much as it goes up. How far the hands are is his who hangs there: `half` is of the beam, for his arms.
export const CROSS = { beam: 155, top: 250, post: 22, below: 40, past: 16, feet: 22 };
const ROUGH = [[0, '#5a3d22'], [0.25, '#8f6539'], [0.65, '#6e4a28'], [1, '#33200f']], Q = 3; // pixels to a unit
const cross = (half) => picture(`cross ${half}`, () => canvas(2 * half * Q, (CROSS.top + CROSS.below) * Q, (g) => {
  const { beam, top, post, below } = CROSS;
  g.scale(Q, Q);
  g.save(); g.translate(half, 0); g.rotate(Math.PI / 2); timber(g, 0, -post / 2, top + below, post, 1.5, ROUGH); g.restore();
  g.fillStyle = 'rgba(0, 0, 0, 0.35)'; g.fillRect(half - post / 2, top - beam + 9, post, 4); // the shade of the beam on the post
  timber(g, 1, top - beam - 9, 2 * half - 2, 18, 2, ROUGH);
  g.fillStyle = 'rgba(30, 16, 5, 0.55)'; // knots
  for (const [x, y, r] of [[-74, 0, 3], [-35, 3, 2], [54, -2, 3.4], [0, 62, 3], [-4, 118, 2.4], [3, 190, 3]]) { g.beginPath(); g.ellipse(half + x, top - beam + y, r * 1.5, r * 0.8, 0, 0, Math.PI * 2); g.fill(); }
  g.save(); g.translate(half, 14); g.rotate(-0.035); // the board, by the hand that wrote the one on the manger
  timber(g, -46, -8, 92, 17, 1.2, [[0, '#e0c48e'], [1, '#b08d56']]);
  g.fillStyle = '#3a2410'; g.font = 'bold 9.4px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(WORDS.crossSign, 0, 1, 86);
  g.restore();
}));
// Standing at x, `up` units out of the hole it stands in.
export function drawCross(ctx, view, x, up, half) {
  const { top, below } = CROSS, k = view.scale, high = top + up, a = worldToScreen(view, x - half, high);
  ctx.drawImage(cross(half), 0, 0, 2 * half * Q, Math.min(high, top + below) * Q, a.sx, a.sy, 2 * half * k, high * k);
}
// A nail at a point of the screen: flying along `angle`, or in the wood (null), when only its head shows.
export function drawNail(ctx, { sx, sy }, k, angle) {
  if (angle !== null) { putTool(ctx, 'nail', { sx, sy }, k, 1, angle); return; }
  ctx.fillStyle = '#dfe6ea'; ctx.strokeStyle = '#1c2226'; ctx.lineWidth = 1.2 * k;
  ctx.beginPath(); ctx.arc(sx, sy, 3.6 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sx - k, sy - k, 1.2 * k, 0, Math.PI * 2); ctx.fill();
}

const made = new Map();
export const picture = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key); };
const parcel = (color) => picture(color, () => canvas(S + 2 * EDGE, S + 2 * EDGE, (g) => paintParcel(g, color)));
const fish = () => picture('fish', () => canvas(FISH.w, FISH.h, paintFish));

// A parcel whose box is w x h world units, standing at (x, y), turned by `angle` around its middle.
export function drawParcel(ctx, view, { x, y, w, h, color, angle = 0 }) {
  const c = worldToScreen(view, x, y + h / 2), kx = (w * view.scale) / S, ky = (h * view.scale) / S;
  ctx.save();
  ctx.translate(c.sx, c.sy); ctx.rotate(angle); ctx.scale(kx, ky);
  ctx.drawImage(parcel(color), -S / 2 - EDGE, -S / 2 - EDGE);
  ctx.restore();
}

// A fish in the box w x h at (x, y), a little larger than it; it swims: a wave runs down the body.
const SLICES = 15;
export function drawFish(ctx, view, { x, y, w, h, dir, tick }) {
  const c = worldToScreen(view, x, y + h / 2), k = (1.5 * w * view.scale) / FISH.w, img = fish(), sw = FISH.w / SLICES;
  ctx.save();
  ctx.translate(c.sx, c.sy); ctx.scale(dir * k, k);
  for (let i = 0; i < SLICES; i++) {
    const tail = 1 - (i + 0.5) / SLICES; // 1 at the tail
    ctx.drawImage(img, i * sw, 0, sw, FISH.h, i * sw - FISH.w / 2, -FISH.h / 2 + 34 * tail * tail * Math.sin(tick * 0.7 + 3 * tail), sw + 0.6, FISH.h);
  }
  ctx.restore();
}

// A tuft of steam or of dust: soft round lobes, lighter above.
const PUFF = 160;
export const tuft = (name, top, low) => picture(name, () => canvas(PUFF, PUFF, (g) => {
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, far = i ? 34 : 0, x = PUFF / 2 + far * Math.cos(a), y = PUFF / 2 + far * Math.sin(a), r = i ? 34 + 8 * Math.sin(i * 5) : 52;
    const f = g.createRadialGradient(x, y, 0, x, y, r), c = Math.sin(a) > 0.2 ? low : top;
    f.addColorStop(0, `rgba(${c}, 0.62)`); f.addColorStop(0.5, `rgba(${c}, 0.4)`); f.addColorStop(1, `rgba(${c}, 0)`);
    g.fillStyle = f; g.fillRect(0, 0, PUFF, PUFF);
  }
}));
export function putTuft(ctx, img, { sx, sy }, r, turn) {
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(turn); ctx.drawImage(img, -r, -r, 2 * r, 2 * r); ctx.restore();
}

// The wave of a hoof: the floor breaks, clods of earth stand up and lie down again, crumbs jump, dust behind.
const CLOD = 120; // the side of the picture of a clod, in pixels
const EARTH = [[0, '#8a6540'], [0.3, '#62432a'], [0.7, '#3b2617'], [1, '#22150c']];
// A broken piece of the floor: a rough lump, its dry crust above, roots, grit and hollows in the wet earth below.
const clod = (n) => picture(`clod${n}`, () => canvas(CLOD, CLOD, (g) => {
  const rnd = dice(31 + 17 * n), mid = CLOD / 2, edge = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2, r = 41 + 9 * Math.sin(3 * a + 2 * n) + 9 * (rnd() - 0.5);
    edge.push([mid + 1.12 * r * Math.cos(a), mid + 0.95 * Math.max(-34, r * Math.sin(a))]);
  }
  const lump = () => { g.beginPath(); for (const [x, y] of edge) g.lineTo(x, y); g.closePath(); };
  lump(); g.fillStyle = shades(g, 0.3 * CLOD, 0.15 * CLOD, 0.65 * CLOD, 0.95 * CLOD, EARTH); g.fill();
  lump(); g.clip();
  for (let i = 0; i < 9; i++) { // where it broke: planes that take the light and planes that do not
    const x = CLOD * rnd(), y = CLOD * (0.3 + 0.6 * rnd()), r = 14 + 16 * rnd(), a = 6 * rnd();
    g.fillStyle = i % 2 ? `rgba(20, 11, 5, ${0.14 + 0.16 * rnd()})` : `rgba(190, 140, 90, ${0.07 + 0.1 * rnd()})`;
    g.beginPath(); for (let k = 0; k < 5; k++) g.lineTo(x + r * Math.cos(a + k * 1.3), y + 0.7 * r * Math.sin(a + k * 1.3)); g.fill();
  }
  g.fillStyle = shades(g, 0, 0.16 * CLOD, 0, 0.44 * CLOD, [[0, 'rgba(206, 164, 112, 0.95)'], [0.5, 'rgba(158, 116, 74, 0.7)'], [1, 'rgba(120, 84, 52, 0)']]);
  g.beginPath(); g.moveTo(0, 0); g.lineTo(CLOD, 0); for (let i = 12; i >= 0; i--) g.lineTo((i / 12) * CLOD, CLOD * (0.33 + 0.12 * rnd())); g.fill(); // the crust
  for (let i = 0; i < 90; i++) { // grit
    const y = CLOD * rnd(), r = 0.7 + 2.1 * rnd() * rnd();
    g.fillStyle = rnd() > 0.55 ? `rgba(224, 186, 136, ${0.15 + 0.35 * rnd()})` : `rgba(14, 8, 4, ${0.25 + 0.35 * rnd()})`;
    g.beginPath(); g.ellipse(CLOD * rnd(), y, 1.4 * r, r, 0, 0, Math.PI * 2); g.fill();
  }
  g.lineCap = 'round';
  for (let i = 0; i < 5; i++) { // roots and straw
    const x = CLOD * (0.2 + 0.6 * rnd()), y = CLOD * (0.3 + 0.5 * rnd());
    g.strokeStyle = i % 2 ? 'rgba(214, 178, 96, 0.8)' : 'rgba(168, 130, 88, 0.55)'; g.lineWidth = 1.2 + rnd();
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8 * (rnd() - 0.5), y + 9, x + 22 * (rnd() - 0.5), y + 12 + 8 * rnd()); g.stroke();
  }
}));
// x and height of the middle, side, how far it leans, when it moves. Those behind first.
const CLODS = [[-14, 17, 38, -0.35, 0.8], [13, 20, 42, 0.3, 2.2], [-31, 8, 34, -0.7, 0], [30, 8, 34, 0.75, 1.3], [0, 11, 44, 0.08, 3.4], [-17, 3, 28, 2.4, 4.4], [16, 3, 30, -2.2, 5.1]];
const CRUMBS = [[-34, 9, 0], [-22, 6, 2.1], [-8, 10, 4], [6, 6, 5.2], [18, 9, 1.2], [29, 5, 3.6], [38, 8, 3.1]];
function drawWave(ctx, view, p) {
  const k = view.scale, dir = Math.sign(p.vx), at = (x, y) => worldToScreen(view, p.x + dir * x, y), dust = tuft('dust', '206, 182, 146', '150, 122, 88');
  const put = (n, x, y, side, turn) => {
    const { sx, sy } = at(x, y);
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(dir * turn); ctx.drawImage(clod(n), -side * k / 2, -side * k / 2, side * k, side * k); ctx.restore();
  };
  for (let i = 0; i < 4; i++) putTuft(ctx, dust, at(-16 - 20 * i, 12 + 3 * i), (26 + 6 * i) * k, p.life * 0.2 + i);
  const gap = at(0, -3); // the floor is open under them
  ctx.fillStyle = 'rgba(12, 6, 2, 0.6)'; ctx.beginPath(); ctx.ellipse(gap.sx, gap.sy, 54 * k, 9 * k, 0, 0, Math.PI * 2); ctx.fill();
  for (const [i, [x, y, side, lean, phase]] of CLODS.entries()) {
    const up = Math.sin(p.life * 0.9 + phase);
    put(i % 3, x, y * (0.85 + 0.25 * up), side, lean + 0.12 * up);
  }
  for (const [i, [x, side, phase]] of CRUMBS.entries()) put(i % 3, x, 8 + 34 * Math.abs(Math.sin(p.life * 0.45 + phase)), side, p.life * 0.6 + phase);
}

// The breath of the ox: it comes out of his mouth, and then it stays. Nobody can see through the middle of it.
const WISPS = [[-58, 40, 40], [56, 46, 38], [-70, -22, 36], [72, -20, 38], [-22, 70, 38], [26, 68, 34], [-20, -62, 36], [30, -60, 32]]; // thin, at the edge
const TUFTS = [[0, 0, 62], [-34, 24, 46], [34, 26, 46], [-42, -14, 46], [42, -12, 46], [0, 46, 44], [-14, -36, 46], [20, -38, 44], [-62, 6, 32], [62, 10, 32], [0, 8, 58]]; // from the middle: x, y, radius
const BLOWN = 12, FADES = 30; // ticks
function drawSteam(ctx, view, z, color, { from, calm }) {
  const k = view.scale, born = getChar(from.charId).moves[z.move].hazard.life - z.life, out = 1 - (1 - Math.min(1, born / BLOWN)) ** 2;
  const floor = worldToScreen(view, z.x, 0), mouth = { x: from.x + Math.sign(z.x - from.x) * 40, y: 170 }, tick = calm ? 0 : z.life;
  const img = tuft('steam', '226, 231, 240', '158, 170, 194'), fade = Math.min(1, z.life / FADES);
  ctx.save();
  ctx.globalAlpha = 0.35 * out * fade; ctx.fillStyle = color; // whose it is
  ctx.beginPath(); ctx.ellipse(floor.sx, floor.sy, (z.w / 2) * k, 7 * k, 0, 0, Math.PI * 2); ctx.fill();
  for (const [i, [x, y, r]] of [...WISPS, ...TUFTS].entries()) {
    const thin = i < WISPS.length, far = thin ? 12 : 5; // the wisps come and go around the thick part
    ctx.globalAlpha = fade * (thin ? 0.45 + 0.25 * Math.sin(tick * 0.06 + i * 2.3) : 0.9);
    const sway = Math.sin(tick * 0.045 + i * 1.7), to = { x: z.x + x + far * sway, y: z.y + z.h / 2 + y + 0.8 * far * Math.cos(tick * 0.035 + i) };
    putTuft(ctx, img, worldToScreen(view, mouth.x + (to.x - mouth.x) * out, mouth.y + (to.y - mouth.y) * out), r * (0.35 + 0.65 * out) * 1.25 * k, tick * 0.006 * (i % 2 ? 1 : -1) + i);
  }
  ctx.restore();
}

// Her venom: a drop that shines, thick in front, drawn out behind, with two smaller ones after it.
export const VENOM = '#b06cf0'; // the drop that poisons, and those that rise from who is poisoned (effects.js)
function drawSpit(ctx, view, p) {
  const c = worldToScreen(view, p.x, p.y + p.h / 2), k = view.scale, dir = Math.sign(p.vx), r = p.h * 0.6, wave = Math.sin(p.life * 0.8);
  ctx.save();
  ctx.translate(c.sx, c.sy); ctx.scale(dir * k, k);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 3 * r);
  glow.addColorStop(0, `${VENOM}99`); glow.addColorStop(1, `${VENOM}00`);
  ctx.fillStyle = glow; ctx.fillRect(-3 * r, -3 * r, 6 * r, 6 * r);
  for (const [x, size] of [[-44, 0.3], [-58, 0.2]]) { ctx.fillStyle = VENOM; ctx.beginPath(); ctx.arc(x, 3 * wave * size * 8, r * size, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = shades(ctx, 0, -r, 0, r, [[0, '#ecdcff'], [0.45, VENOM], [1, '#4b1f7a']]);
  ctx.beginPath(); ctx.moveTo(-36, 3 * wave); ctx.quadraticCurveTo(-12, -r, 4, -r); ctx.arc(4, 0, r, -Math.PI / 2, Math.PI / 2); ctx.quadraticCurveTo(-12, r, -36, 3 * wave); ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'; ctx.beginPath(); ctx.ellipse(7, -0.4 * r, 0.32 * r, 0.2 * r, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

const LOOK = {
  regalo: (ctx, view, p, color) => drawParcel(ctx, view, { ...p, color, angle: p.vx * p.life * -0.02 }),
  pesce: (ctx, view, p) => drawFish(ctx, view, { ...p, dir: Math.sign(p.vx), tick: p.life }),
  martello: (ctx, view, p) => { // head over handle, around the middle of the handle
    const c = worldToScreen(view, p.x, p.y + p.h / 2), k = view.scale * 1.15, a = p.life * -0.42, mid = 20 * k, dir = Math.sign(p.vx);
    putTool(ctx, 'hammer', { sx: c.sx - dir * mid * Math.cos(a), sy: c.sy - mid * Math.sin(a) }, k, dir, a);
  },
  zoccolata: drawWave,
  sputo: drawSpit,
};
export const PROJECTILES = Object.keys(LOOK);
export function drawProjectile(ctx, view, p, color) { LOOK[p.move](ctx, view, p, color); }

// What lies on the floor. A look with `over` is drawn over the fighters, the others behind them.
const LIES = {
  chiodo: { draw(ctx, view, z, color) { // it stands on its head, larger than a nail: it has to be seen on a phone
    const c = worldToScreen(view, z.x, z.y), k = view.scale;
    ctx.save();
    ctx.globalAlpha = 0.5; ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(c.sx, c.sy, 19 * k, 4.5 * k, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    putTool(ctx, 'nail', { sx: c.sx, sy: c.sy - k }, k, 1, -Math.PI / 2);
    const shine = Math.max(0, Math.sin(z.life * 0.09)); // the point catches the light of the lantern
    ctx.save();
    ctx.globalAlpha = shine; ctx.strokeStyle = '#fff6d0'; ctx.lineWidth = 1.4 * k; ctx.lineCap = 'round';
    for (const [dx, dy] of [[7, 0], [0, 7]]) { ctx.beginPath(); ctx.moveTo(c.sx - dx * k, c.sy - (29 + dy) * k); ctx.lineTo(c.sx + dx * k, c.sy - (29 - dy) * k); ctx.stroke(); }
    ctx.restore();
  } },
  fiato: { over: true, draw: drawSteam },
};
export const HAZARDS = Object.keys(LIES);
export const isOver = (z) => !!LIES[z.move].over;
// `from`: the fighter it belongs to, `calm`: the player asked for less motion.
export function drawHazard(ctx, view, z, color, { from, calm = false }) { LIES[z.move].draw(ctx, view, z, color, { from, calm }); }
