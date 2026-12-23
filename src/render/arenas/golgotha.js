import { T } from '../../data/strings.js';
import { board, lines } from './boards.js';
import { wood } from './brushes.js';
import { BACK } from './stage.js';

// Golgotha, at night under a storm: the top of the hill, a low ridge of rock with two crosses, the walled city behind it, two torches on their poles. All of it is
// pictures (assets/arenas/golgotha/), with the wide light of the torches in them.
// Between the two crosses, the hole of the third, empty, and the earth that came out of it; beside it a board on its stake says when he comes back.
const HOLE = [806, 385], SIGN = [784, 338];
function sign(g, b, rnd) {
  const [hx, hy] = HOLE, [x, y] = SIGN;
  for (let i = 0; i < 11; i++) { // the earth, in clods, lit from above
    const cx = hx + 19 + 15 * rnd(), cy = hy - 1 + 3 * rnd(), rx = 3 + 4 * rnd(), ry = 1.6 + 1.8 * rnd();
    g.fillStyle = 'rgb(48, 42, 40)'; g.beginPath(); g.ellipse(cx, cy + 0.8, rx, ry, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgb(98, 86, 74)'; g.beginPath(); g.ellipse(cx, cy, rx * 0.9, ry * 0.75, 0, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#04030a'; g.beginPath(); g.ellipse(hx, hy, 15, 4.4, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(168, 156, 140, 0.6)'; g.lineWidth = 1; g.beginPath(); g.ellipse(hx, hy, 15.4, 4.8, 0, 0.08 * Math.PI, 0.92 * Math.PI); g.stroke();
  wood(g, rnd, x - 2.5, y, 5, hy + 3 - y, [84, 70, 56], 'y'); board(g, rnd, x, y, lines(T.crossSign, 9), { tone: [136, 118, 96], turn: 0.05 });
}

export default {
  id: 'golgotha', music: 'golgotha',
  planes: [
    { id: 'sky', far: 0.85, clear: false, picture: 'sky', box: [-92, -280.0, 1692, 404.0] },
    { id: 'mid', far: 0.55, clear: true, picture: 'mid', box: [-236.0, 67.11, 1812.0, 404.44] },
    { id: 'floor', far: null, clear: false, picture: 'floor', box: [-1545, 396, 3029, 706] },
    { id: 'wall', far: BACK, clear: true, picture: 'wall', box: [-360, 104.23, 1928, 419.63] },
    { id: 'sign', far: BACK, clear: true, seed: 9, box: [SIGN[0] - 58, SIGN[1] - 28, HOLE[0] + 44, HOLE[1] + 7], paint: sign },
    { id: 'front', far: -0.7, clear: true, front: true, picture: 'front', box: [-900, 452, 2414, 548], parts: [[-228, 476, -84, 548], [444, 476, 588, 548], [1164, 476, 1260, 548], [324, 500, 420, 548], [1692, 500, 1812, 548], [2004, 500, 2100, 548]] },
  ],
  lamps: [{ x: 400, y: 196 }, { x: 1200, y: 196 }],
  lamp: { color: 0xd9b5a9, glow: [[0, 'rgba(255, 190, 96, 0.55)'], [0.25, 'rgba(255, 160, 70, 0.24)'], [1, 'rgba(255, 140, 50, 0)']], reach: 170, steady: 0.76, waves: [[0.1, 4], [0.07, 1.7]], gutter: [0.8, 36, 64] }, // torches: the flame lies down and comes up
  night: { sky: 0x99a6c8, bounce: 0.25 },
};
