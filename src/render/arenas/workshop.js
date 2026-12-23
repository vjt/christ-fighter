import { T } from '../../data/strings.js';
import { dice } from '../dice.js';
import { board, hung, lines } from './brushes.js';
import { BACK } from './stage.js';

// San Giuseppe's workshop, at night: a wall of stone and timber with his tools, a gate open on the yard and the moon, two oil lanterns that hang from the long beam before
// the racks. All of it is pictures (assets/arenas/workshop/), with the wide light of the lanterns in them.
const LAMPS = [400, 1200], GATE = [694, 907];   // where the lanterns hang, and the gate, from side to side

// Dust and shavings that fall slowly through the light of the lanterns: each has its place, its speed and its sway from the dice.
const DUST = Array.from({ length: 14 }, (_, i) => { const r = dice(i + 7); return { x: LAMPS[i % 2] + 240 * (r() - 0.5), y: 330 * r(), speed: 0.2 + 0.25 * r(), sway: 6 + 10 * r(), at: 6 * r(), size: 1 + 1.2 * r() }; });
function drift(ctx, t) {
  ctx.fillStyle = 'rgba(255, 214, 150, 0.45)';
  for (const d of DUST) ctx.fillRect(d.x + d.sway * Math.sin(t / 41 + d.at), 60 + ((d.y + t * d.speed) % 330), d.size * 1.6, d.size);
}

// What he makes to order, on a board over the bench.
const SIGN = [562, 242];
function sign(g, b, rnd) {
  const [x, y] = SIGN;
  hung(g, x, y - 17, 28, 20); board(g, rnd, x, y, lines(T.workshopSign, 9), { tone: [150, 124, 88] });
}

export default {
  id: 'workshop', music: 'workshop',
  planes: [
    { id: 'out', far: 0.9, clear: false, picture: 'out', box: [306, 92, 1294, 388], through: GATE, sealed: true },
    { id: 'yard', far: 0.55, clear: true, picture: 'yard', box: [529, 197, 1071, 378], through: GATE, sealed: true },
    { id: 'floor', far: null, clear: false, picture: 'floor', box: [-1545, 396, 3029, 706] },
    { id: 'wall', far: BACK, clear: true, picture: 'wall', box: [-360, -280, 1928, 420], alive: drift },
    { id: 'sign', far: BACK, clear: true, seed: 5, box: [SIGN[0] - 58, SIGN[1] - 42, SIGN[0] + 58, SIGN[1] + 28], paint: sign },
    { id: 'front', far: -0.7, clear: true, front: true, picture: 'front', box: [-900, 452, 2414, 548], parts: [[276, 452, 540, 548], [-276, 476, -36, 548], [1164, 476, 1260, 548], [1668, 476, 1812, 548]] },
  ],
  lamps: LAMPS.map((x) => ({ hook: [x, 28], cord: 162 })),
  lamp: { color: 0xd1b8a8, glow: [[0, 'rgba(255, 190, 96, 0.55)'], [0.25, 'rgba(255, 160, 70, 0.24)'], [1, 'rgba(255, 140, 50, 0)']], reach: 170, steady: 0.8, waves: [[0.06, 9], [0.04, 3.1]], picture: 'lantern', box: [-13.2, -1, 14.4, 181.7], sway: [0.2, 64, 150], gutter: [0.6, 30, 40] }, // oil lanterns on a long cord, the flame behind glass
  night: { sky: 0x98a5cd, bounce: 0.32 },
};
