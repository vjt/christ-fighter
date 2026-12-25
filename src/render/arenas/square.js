import { T } from '../../data/strings.js';
import { board, hung, lines } from './boards.js';
import { BACK } from './stage.js';

// The square of the village of the crib, at night: houses of cork and plaster with their windows lit, a fountain that does not run, stairs that go up into nothing, the
// washing on a line, a stall with a tarpaulin over it; behind them hills, and the lights of who lives there. All of it is pictures (assets/arenas/square/), with the wide
// light of the two lanterns in them. On the rope of the stall hangs a board that says why it is shut.
T.squareSign = 'CHIUSO PER RISSA'; // it comes with the place, not with the first page
const STALL = 0.2, SIGN = [522, 312];
function sign(g, b, rnd) { const [x, y] = SIGN; hung(g, x, y - 17, 30, 14); board(g, rnd, x, y, lines(T.squareSign, 10), { tone: [166, 140, 100], turn: -0.04 }); }

export default {
  id: 'square', music: 'square',
  planes: [
    { id: 'sky', far: 0.85, clear: false, picture: 'sky', box: [-92, -280, 1692, 278] },
    { id: 'mid', far: 0.55, clear: true, picture: 'mid', box: [-236, 172, 1812, 278] },
    { id: 'floor', far: null, clear: false, picture: 'floor', box: [-1545, 396, 3029, 706] },
    { id: 'wall', far: BACK, clear: true, picture: 'wall', box: [-360, -110.8, 1928, 418] },
    { id: 'wash', far: BACK, clear: true, picture: 'wash', box: [671.2, 82.4, 984.7, 194.3], sways: [0.04, 45], parts: [[684.4, 92.1, 723.2, 140.7], [725.6, 93.8, 800.8, 167], [803.2, 95.8, 847, 165.6], [849.4, 94.6, 888.1, 143.2], [898, 93.1, 935, 162.9]] },
    { id: 'stall', far: STALL, clear: true, picture: 'stall', box: [372, 162, 695, 420] },
    { id: 'sign', far: STALL, clear: true, seed: 7, box: [SIGN[0] - 62, SIGN[1] - 36, SIGN[0] + 62, SIGN[1] + 28], paint: sign },
    { id: 'front', far: -0.7, clear: true, front: true, picture: 'front', box: [-900, 452, 2414, 548], parts: [[-204, 452, -84, 548], [1188, 476, 1284, 548], [1668, 476, 1812, 548], [2028, 476, 2076, 548]] },
  ],
  lamps: [{ x: 408, y: 186 }, { x: 1200, y: 174 }],
  lamp: { color: 0xd1b8a8, glow: [[0, 'rgba(255, 190, 96, 0.55)'], [0.25, 'rgba(255, 160, 70, 0.24)'], [1, 'rgba(255, 140, 50, 0)']], reach: 170, steady: 0.8, waves: [[0.06, 9], [0.04, 3.1]], gutter: [0.6, 30, 40] },
  night: { sky: 0x98a5cd, bounce: 0.3 },
};
