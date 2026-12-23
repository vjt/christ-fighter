import { T } from '../../data/strings.js';
import { board, hung, lines } from './brushes.js';
import { BACK } from './stage.js';

// The North Pole, at night under the lights of the sky: the house where the toys are made, with its sleigh, its sacks and its woodpile, firs and huts far away, two
// lamps on their posts beside the house. All of it is pictures (assets/arenas/pole/), with the wide light of the lamps in them.
// On the door, when he comes back.
const SIGN = [800, 338];
function sign(g, b, rnd) {
  const [x, y] = SIGN;
  hung(g, x, y - 17, 20, 18); board(g, rnd, x, y, lines(T.poleSign, 6), { tone: [176, 146, 100], turn: -0.04 });
}

export default {
  id: 'pole', music: 'pole',
  planes: [
    { id: 'sky', far: 0.85, clear: false, picture: 'sky', box: [-92, -280.0, 1692, 396.0] },
    { id: 'mid', far: 0.55, clear: true, picture: 'mid', box: [-236.0, 52.0, 1812.0, 396.0] },
    { id: 'floor', far: null, clear: false, picture: 'floor', box: [-1545, 396, 3029, 706] },
    { id: 'wall', far: BACK, clear: true, picture: 'wall', box: [-360, 175.62, 1928, 420] },
    { id: 'sign', far: BACK, clear: true, seed: 5, box: [SIGN[0] - 44, SIGN[1] - 40, SIGN[0] + 44, SIGN[1] + 28], paint: sign },
    { id: 'front', far: -0.7, clear: true, front: true, picture: 'front', box: [-900, 452, 2414, 548], parts: [[-204, 452, -108, 548], [1164, 452, 1260, 548], [276, 476, 468, 548], [2004, 476, 2172, 548], [492, 500, 564, 548], [1740, 500, 1788, 548]] },
  ],
  lamps: [{ x: 400, y: 196 }, { x: 1200, y: 196 }],
  lamp: { color: 0xcdb9aa, glow: [[0, 'rgba(255, 190, 96, 0.55)'], [0.25, 'rgba(255, 160, 70, 0.24)'], [1, 'rgba(255, 140, 50, 0)']], reach: 170, steady: 0.8, waves: [[0.05, 11], [0.03, 3.7]], gutter: [0.9, 12, 52] }, // street lamps: they blink
  night: { sky: 0x8caca9, bounce: 0.5 },
};
