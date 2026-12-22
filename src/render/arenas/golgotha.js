import { T } from '../../data/strings.js';
import { board, lines, wood } from './brushes.js';
import { BACK } from './stage.js';

// Golgotha, at night under a storm: the top of the hill, a low ridge of rock with two crosses, the walled city behind it, two torches on their poles. All of it is
// pictures (assets/arenas/golgotha/), with the wide light of the torches in them.
// Between the two crosses, the hole of the third, empty, and the earth that came out of it; beside it a board on its stake says when he comes back.
const HOLE = [770, 384], SIGN = [712, 342];
function sign(g, b, rnd) {
  const [hx, hy] = HOLE, [x, y] = SIGN;
  g.fillStyle = 'rgb(66, 58, 52)';
  for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(hx + 15 + 9 * rnd(), hy - 1 + 3 * rnd(), 3 + 4 * rnd(), 1.4 + 1.6 * rnd(), 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#04030a'; g.beginPath(); g.ellipse(hx, hy, 12, 3.6, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(160, 148, 132, 0.55)'; g.lineWidth = 0.9; g.beginPath(); g.ellipse(hx, hy, 12.4, 4, 0, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
  wood(g, rnd, x - 2.5, y, 5, hy + 4 - y, [84, 70, 56], 'y'); board(g, rnd, x, y, lines(T.crossSign, 9), { tone: [136, 118, 96], turn: 0.05 });
}

export default {
  id: 'golgotha', music: null,
  planes: [
    { id: 'sky', far: 0.85, clear: false, picture: 'sky', box: [-92, -280.0, 1692, 404.0] },
    { id: 'mid', far: 0.55, clear: true, picture: 'mid', box: [-236.0, 27.11, 1812.0, 404.44] },
    { id: 'floor', far: null, clear: false, picture: 'floor', box: [-1545, 396, 3029, 706] },
    { id: 'wall', far: BACK, clear: true, picture: 'wall', box: [-360, -25.17, 1928, 420] },
    { id: 'sign', far: BACK, clear: true, seed: 5, box: [SIGN[0] - 50, SIGN[1] - 24, HOLE[0] + 34, HOLE[1] + 6], paint: sign },
    { id: 'front', far: -0.7, clear: true, front: true, picture: 'front', box: [-900, 452, 2414, 548], parts: [[-228, 476, -84, 548], [444, 476, 588, 548], [1164, 476, 1260, 548], [324, 500, 420, 548], [1692, 500, 1812, 548], [2004, 500, 2100, 548]] },
  ],
  lamps: [{ x: 400, y: 196 }, { x: 1200, y: 196 }],
  lamp: { color: 0xff8c3c, glow: [[0, 'rgba(255, 190, 96, 0.55)'], [0.25, 'rgba(255, 160, 70, 0.24)'], [1, 'rgba(255, 140, 50, 0)']], reach: 170, steady: 0.76, waves: [[0.1, 4], [0.07, 1.7]] },
  night: { sky: 0x6a7fb0, bounce: 0.25 },
};
