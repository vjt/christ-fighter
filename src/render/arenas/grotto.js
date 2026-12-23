import { T } from '../../data/strings.js';
import { dice } from '../dice.js';
import { board, lines } from './boards.js';
import { wood } from './brushes.js';
import { BACK, FAR } from './stage.js';

// The grotto of the Madonna Serpente, at night: the mouth of a cave with its fringe of stalactites, behind it a lake under the rock and columns before the lake, a low step
// with small candles and roses, two candelabra at the wall. All of it is pictures (assets/arenas/grotto/), with the wide light of the candelabra in them.
const FLAMES = [[-168.7, 368.4], [139.7, 375.8], [463.0, 375.2], [681.1, 373.9], [969.1, 370.5], [1080.9, 372.3], [1426.7, 375.8], [1736.3, 368.4]];   // the small candles on the step, as the picture has them

// Their flames: a small light on each, that trembles by itself, and gutters when a blow shakes the place. Each has its own two paces from the dice.
const TREMBLE = FLAMES.map((_, i) => { const r = dice(i + 3); return [5 + 4 * r(), 1.7 + 1.5 * r(), 6 * r()]; });
function flames(ctx, t, glow, gust) {
  ctx.globalCompositeOperation = 'lighter';
  FLAMES.forEach(([x, y], i) => {
    const [slow, fast, at] = TREMBLE[i], much = (0.5 + 0.14 * Math.sin(t / slow + at) + 0.1 * Math.sin(t / fast)) * gust(x), reach = 15 + 5 * much;
    ctx.globalAlpha = much; ctx.drawImage(glow, x - reach, y - reach, 2 * reach, 2 * reach);
  });
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

// A board on its stake at the edge of the water, behind the step.
const SIGN = [832, 336];
function sign(g, b, rnd) {
  const [x, y] = SIGN;
  wood(g, rnd, x - 2.5, y, 5, FAR - y, [78, 74, 72], 'y'); board(g, rnd, x, y, lines(T.grottoSign, 9), { tone: [124, 118, 112], turn: 0.04 });
}

export default {
  id: 'grotto', music: 'grotto',
  planes: [
    { id: 'deep', far: 0.85, clear: false, picture: 'deep', box: [-92, -8.22, 1692, 400.32] },
    { id: 'mid', far: 0.55, clear: true, picture: 'mid', box: [-236, -8.0, 1812, 400.0], parts: [[-236, -8.0, 1812, 312.0], [-236, 392.0, -196, 400.0], [1804, 392.0, 1812, 400.0]] },
    { id: 'floor', far: null, clear: false, picture: 'floor', box: [-1545, 396, 3029, 706] },
    { id: 'sign', far: BACK, clear: true, seed: 5, box: [SIGN[0] - 58, SIGN[1] - 28, SIGN[0] + 58, FAR], paint: sign },
    { id: 'wall', far: BACK, clear: true, picture: 'wall', box: [-360, -280, 1928, 420], alive: flames },
    { id: 'front', far: -0.7, clear: true, front: true, picture: 'front', box: [-900, 452, 2414, 548], parts: [[-876, 452, -684, 548], [-540, 452, 324, 548], [852, 452, 948, 548], [1716, 452, 2414, 548], [516, 476, 660, 548], [1188, 476, 1356, 548], [1524, 476, 1644, 548]] },
  ],
  lamps: [{ x: 400, y: 196 }, { x: 1200, y: 196 }],
  lamp: { color: 0xccb9ab, glow: [[0, 'rgba(255, 190, 96, 0.55)'], [0.25, 'rgba(255, 160, 70, 0.24)'], [1, 'rgba(255, 140, 50, 0)']], reach: 170, steady: 0.78, waves: [[0.09, 5], [0.06, 1.9]], gutter: [0.9, 48, 96] }, // candles: nearly out
  night: { sky: 0x8aaac2, bounce: 0.22 },
};
