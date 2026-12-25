import { T } from '../../data/strings.js';
import { dice } from '../dice.js';
import { FONT, glow, gradient } from './brushes.js';
import { BACK } from './stage.js';

// The newsroom of a small television, at night, on the air: a set of three painted flats in a dark shed, a desk with a telephone and an empty chair, six old screens
// with nothing on them, and a door ajar on a lit corridor. All of it is pictures (assets/arenas/newsroom/), with the wide light of the two spotlights in them; the lamp
// over the door is painted here, for its words.
T.onAir = 'IN ONDA'; // it comes with the place, not with the first page
const DOOR = [919.5, 1002.4], AIR = [961, 181], DESK = 0.15; // the opening of the door, from side to side; the lamp over it; how far the desk stands

function air(g) {
  const [x, y] = AIR, w = 60, h = 19;
  glow(g, x, y, 58, [[0, 'rgba(255, 50, 30, 0.42)'], [0.45, 'rgba(255, 40, 20, 0.14)'], [1, 'rgba(255, 30, 10, 0)']]);
  g.fillStyle = '#120c0b'; g.fillRect(x - w / 2 - 2.5, y - h / 2 - 2.5, w + 5, h + 5);
  g.fillStyle = gradient(g, 0, y - h / 2, 0, y + h / 2, [[0, '#f2482e'], [0.5, '#d81f18'], [1, '#960d10']]); g.fillRect(x - w / 2, y - h / 2, w, h);
  g.font = `700 12.5px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe9d8'; g.fillText(T.onAir, x, y + 1, w - 6);
}
// It trembles, as one does whose contact is loose, and a blow puts most of it out: what it has lost is a shade over it.
function trembles(ctx, t, _, gust) {
  const lost = 1 - gust(AIR[0]) * (0.9 + 0.1 * Math.sin(t / 7) * Math.sin(t / 2.3) - (Math.sin(t / 53) > 0.96 ? 0.35 : 0));
  ctx.globalAlpha = lost; ctx.fillStyle = '#0c0405'; ctx.fillRect(AIR[0] - 30, AIR[1] - 9.5, 60, 19);
}

// The six screens, the glass of each: a pale bar goes down it, slowly, each at its own time; on those with noise the lines jump.
const SCREENS = [[379, 184, 27, 24], [432, 189, 24, 23], [379, 223, 26, 24], [432, 226, 23, 23], [379, 263, 25, 23], [432, 264, 23, 22]], NOISE = [0, 3, 4];
function screens(ctx, t) {
  ctx.fillStyle = 'rgba(206, 224, 255, 0.16)';
  SCREENS.forEach(([x, y, w, h], i) => ctx.fillRect(x + 1, y + 1 + ((t * (0.09 + 0.013 * i) + 11 * i) % (h - 7)), w - 2, 5));
  const r = dice(t >> 2); ctx.fillStyle = 'rgba(222, 232, 255, 0.5)';
  for (const i of NOISE) { const [x, y, w, h] = SCREENS[i]; for (let n = 0; n < 2; n++) ctx.fillRect(x + 2 + (w - 14) * r(), y + 2 + (h - 5) * r(), 4 + 7 * r(), 0.9); }
}

// Loose sheets, on the desk and before it: they lie, and a blow that shakes the stage sends them up; they come down where they were. Each: where, and which way it turns.
const SHEETS = [[688, 316, 1], [764, 318, -1], [826, 317, 1], [588, 424, -1], [846, 427, 1]], SLANT = 2;
function sheets(ctx, t, _, gust) {
  ctx.fillStyle = '#7f7d79'; ctx.transform(1, 0, -SLANT, 1, 0, 0);
  for (const [x, y, way] of SHEETS) {
    const up = 1 - gust(x), deep = 1.3 + 9 * up; // seen from its edge as it lies, from above as it flies
    if (!up) { ctx.fillRect(x + SLANT * y - 8, y - deep, 16, 2 * deep); continue; }
    ctx.save(); ctx.translate(x + 22 * way * up + SLANT * (y - 58 * up), y - 58 * up); ctx.rotate(1.1 * way * up); ctx.fillRect(-8, -deep, 16, 2 * deep); ctx.restore();
  }
}

export default {
  id: 'newsroom', music: 'newsroom',
  planes: [
    { id: 'out', far: 0.44, clear: false, picture: 'out', box: [828, 200, 1094, 398], through: DOOR, sealed: true },
    { id: 'floor', far: null, clear: false, picture: 'floor', box: [-1545, 396, 3029, 706] },
    { id: 'wall', far: BACK, clear: true, picture: 'wall', box: [-360, -280, 1928, 446], alive: screens },
    { id: 'door', far: BACK, clear: true, picture: 'door', box: [939.4, 208.7, 1002.4, 394], swings: [DOOR[1], 2] },
    { id: 'air', far: BACK, clear: true, seed: 1, box: [AIR[0] - 58, AIR[1] - 58, AIR[0] + 58, AIR[1] + 58], paint: air, alive: trembles },
    { id: 'desk', far: DESK, clear: true, picture: 'desk', box: [557, 292, 879, 427], alive: sheets },
    { id: 'front', far: -0.7, clear: true, front: true, picture: 'front', box: [-900, 452, 2414, 548], parts: [[-228, 452, -60, 548], [1188, 476, 1284, 548], [1692, 476, 1788, 548], [2004, 476, 2100, 548]] },
  ],
  lamps: [400, 1200].map((x) => ({ hook: [x, -20], cord: 147 })),
  lamp: { color: 0xd1b8a8, glow: [[0, 'rgba(255, 214, 150, 0.5)'], [0.25, 'rgba(255, 180, 100, 0.2)'], [1, 'rgba(255, 150, 70, 0)']], reach: 190, steady: 0.8, waves: [[0.03, 9], [0.02, 3.1]], picture: 'spot', box: [-31.9, 0, 31.9, 178], sway: [0.12, 61, 150], gutter: [0.6, 30, 40] }, // spotlights on an iron pipe
  night: { sky: 0x98a5cd, bounce: 0.3 },
};
