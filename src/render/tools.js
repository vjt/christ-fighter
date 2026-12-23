import { edge, paintFish, shades, STEEL, T, timber, TOOLS } from './props.js';
import { rounded } from './view.js';

// The things that are held in a hand and nowhere else, beside those of props.js, which fly and lie too: the saw and the plane, a fish by its tail, the load of the donkey, a sack with a pot and an anvil on it,
// full and `emptied`, the sack of the presents, held by its neck, a plank, whole and as what is left of it once it is broken, and the bell on the fist of the ox. In 3D they are in figures/solid/things.js.
export const HELD = ['hammer', 'saw', 'plane', 'fish', 'load', 'emptied', 'sack', 'plank', 'stub', 'bell'];
function bag(g, r) { // half as high as `r`
  g.fillStyle = shades(g, 0, -r, 0, r, SACK); g.beginPath(); g.moveTo(-5, 0); g.bezierCurveTo(-2, -r, 10, 1 - r, 18, 2 - r); g.bezierCurveTo(32, 2 - r, 33, r - 3, 24, r); g.bezierCurveTo(12, r + 2, -3, r, -5, 0); g.fill(); edge(g);
  g.strokeStyle = 'rgba(70, 44, 18, 0.6)'; g.lineWidth = 0.8; for (const x of [4, 12, 20]) { g.beginPath(); g.moveTo(x, 3 - r); g.quadraticCurveTo(x + 4, 1, x, r - 1); g.stroke(); }
}
const COPPER = [[0, '#f0a26a'], [0.4, '#b5652f'], [1, '#5e2f12']], SACK = [[0, '#dcbf8c'], [0.5, '#b08d58'], [1, '#6b4f2a']], IRON = [[0, '#8d97a3'], [0.25, '#4a525c'], [1, '#1d2127']];
// Its middle at (0, 0), 26 long and 20 high, the horn at the right.
export function anvil(g) {
  g.fillStyle = shades(g, 0, -10, 0, 10, IRON); g.beginPath(); g.moveTo(-13, -10); g.lineTo(6, -10); g.quadraticCurveTo(12, -9.5, 13, -8); g.quadraticCurveTo(10, -3, 4, -2.5); g.lineTo(3.5, 4); g.lineTo(9, 7); g.lineTo(9, 10); g.lineTo(-10, 10); g.lineTo(-10, 7); g.lineTo(-4.5, 4); g.lineTo(-5, -2.5); g.lineTo(-13, -4); g.closePath(); g.fill(); edge(g);
  g.fillStyle = 'rgba(255, 255, 255, 0.45)'; g.fillRect(-12, -9.6, 18, 1.2);
}
const BURLAP = [[0, '#f0d6a0'], [0.4, '#cfa262'], [1, '#6b461d']], GOLD = [[0, '#ffe69a'], [1, '#a8741c']], PINE = [[0, '#8a5f2e'], [0.3, '#e0ab66'], [0.65, '#c48a48'], [1, '#6a441c']];
const ink = (g, w = 0.8) => { g.strokeStyle = 'rgba(40, 24, 8, 0.8)'; g.lineWidth = w; g.stroke(); };
function broken(g, x, to) { // a plank from x on, that ends in splinters
  g.beginPath(); g.moveTo(x, -4.5); g.lineTo(to - 4, -4.5); g.lineTo(to + 3, -3); g.lineTo(to - 5, -1.5); g.lineTo(to + 6, 0.5); g.lineTo(to - 3, 1.8); g.lineTo(to + 1, 4.5); g.lineTo(x, 4.5); g.closePath();
}
Object.assign(TOOLS, {
  saw: { box: [-9, -9, 76, 20], paint(g) {
    g.fillStyle = shades(g, 0, -4, 0, 8, STEEL);
    g.beginPath(); g.moveTo(8, -5); g.lineTo(64, -3); g.lineTo(64, 1);
    for (let x = 64; x > 10; x -= 3) { g.lineTo(x - 1.5, 7.5 - (x - 8) * 0.075); g.lineTo(x - 3, 5.2 - (x - 8) * 0.075); }
    g.closePath(); g.fill(); edge(g);
    timber(g, -8, -6, 18, 13, 5);
    g.globalCompositeOperation = 'destination-out'; rounded(g, -3.5, -2.6, 7.5, 5.6, 2.5); g.fill(); g.globalCompositeOperation = 'source-over';
  } },
  plane: { box: [-20, -16, 60, 28], paint(g) {
    g.fillStyle = shades(g, 0, -14, 0, 0, STEEL); // the iron, leaning back out of the mouth
    g.beginPath(); g.moveTo(10, 2); g.lineTo(3, -15); g.lineTo(7, -15.6); g.lineTo(15, 2); g.closePath(); g.fill(); edge(g);
    timber(g, -18, -1, 56, 10, 1.6); rounded(g, -18, -1, 56, 10, 1.6); edge(g);
    timber(g, 24, -8, 6, 8, 2.5); timber(g, -13, -9, 6, 9, 2.5); // the two grips
    g.fillStyle = shades(g, 0, 8, 0, 10.6, STEEL); g.fillRect(-18, 8.4, 56, 2);
  } },
  fish: { box: [-10, -15.5, 58.5, 31], paint(g) { g.translate(-10, -17); g.scale(1 / T, 1 / T); paintFish(g); } },
  load: { box: [-7, -22.5, 67.5, 41.5], paint(g) {
    g.scale(1.15, 1.15); g.fillStyle = shades(g, 0, -20, 0, -8, COPPER); rounded(g, 4, -19, 15, 10, 3); g.fill(); edge(g);
    bag(g, 15); g.translate(39, 0); anvil(g);
  } },
  emptied: { box: [-7, -10, 40, 20], paint(g) { bag(g, 7); } },
  sack: { box: [-10, -25, 65, 50], paint(g) {
    g.fillStyle = shades(g, 0, -9, 0, 9, BURLAP); g.beginPath(); g.moveTo(1, -3); g.lineTo(-7, -9); g.lineTo(-5, -4); g.lineTo(-9, 0); g.lineTo(-5, 4); g.lineTo(-7, 9); g.lineTo(1, 3); g.closePath(); g.fill(); ink(g);
    const bag = () => { g.beginPath(); g.moveTo(3, -3.5); g.bezierCurveTo(12, -7, 13, -23, 32, -23.5); g.bezierCurveTo(48, -24, 54.5, -12, 54, 1); g.bezierCurveTo(53.5, 16, 46, 23.5, 31, 23); g.bezierCurveTo(14, 22, 13, 7, 3, 3.5); g.closePath(); };
    bag(); g.fillStyle = shades(g, 0, -24, 0, 24, BURLAP); g.fill(); ink(g, 1);
    g.save(); bag(); g.clip(); g.strokeStyle = 'rgba(90, 58, 20, 0.45)'; g.lineWidth = 1.1; g.lineCap = 'round';
    for (const [y, far] of [[-14, 22], [-5, 30], [6, 28], [15, 20]]) { g.beginPath(); g.moveTo(5, y / 6); g.quadraticCurveTo(14, y * 0.7, far, y); g.stroke(); } // the folds that go to its neck
    g.fillStyle = 'rgba(255, 244, 214, 0.35)'; g.beginPath(); g.moveTo(38, -22); g.lineTo(53, -13); g.lineTo(46, -3); g.lineTo(31, -11); g.closePath(); g.fill(); // the corner of a box in it
    g.restore();
    g.fillStyle = '#b8322a'; g.beginPath(); g.moveTo(26, 2); g.lineTo(39, 4); g.lineTo(37, 16); g.lineTo(24, 14); g.closePath(); g.fill(); g.setLineDash([2, 1.6]); g.strokeStyle = '#ffe9b8'; g.lineWidth = 0.9; g.stroke(); g.setLineDash([]); // a patch
    g.fillStyle = shades(g, 0, -4, 0, 4, GOLD); rounded(g, 0, -4.4, 4, 8.8, 1.6); g.fill(); ink(g, 0.6);
  } },
  plank: { box: [-9, -6, 86, 12], paint(g) {
    timber(g, -8, -4.5, 84, 9, 0.8, PINE); rounded(g, -8, -4.5, 84, 9, 0.8); ink(g);
    g.fillStyle = '#4a2f14'; for (const x of [48, 71]) { g.beginPath(); g.ellipse(x, 0.6, 2.2, 1.3, 0.2, 0, 2 * Math.PI); g.fill(); } // two knots
  } },
  stub: { box: [-9, -6, 46, 12], paint(g) { g.save(); broken(g, -8, 29); g.clip(); timber(g, -8, -4.5, 46, 9, 0, PINE); g.restore(); broken(g, -8, 29); ink(g); } },
  bell: { box: [-10, -23, 42, 44], paint(g) { // a cowbell strapped on the fist, its side before the knuckles
    g.fillStyle = shades(g, 0, -10, 0, 10, [[0, '#8f5a34'], [0.4, '#a86c40'], [1, '#4a2a14']]); rounded(g, -7, -10, 14, 20, 3); g.fill(); edge(g); // the strap
    g.strokeStyle = '#a07a1c'; g.lineWidth = 2.6; g.beginPath(); g.arc(16, -16, 4.6, Math.PI, 0); g.stroke(); // what it hangs by
    g.fillStyle = '#3a2a1c'; g.beginPath(); g.arc(16, 16, 4, 0, Math.PI * 2); g.fill(); // the clapper
    g.fillStyle = shades(g, 2, 0, 30, 0, [[0, '#8a5a12'], [0.35, '#e0a63a'], [0.62, '#ffe9a0'], [1, '#9a6a18']]);
    g.beginPath(); g.moveTo(7, -14); g.quadraticCurveTo(16, -18, 25, -14); g.quadraticCurveTo(26.5, 0, 30, 12); g.lineTo(2, 12); g.quadraticCurveTo(5.5, 0, 7, -14); g.fill(); edge(g);
    rounded(g, 1, 10.5, 30, 4, 2); g.fill(); edge(g); // the rim
  } },
});
