import { edge, shades, STEEL, timber, TOOLS } from './props.js';

// The things that are held in a hand and nowhere else, beside those of props.js, which fly and lie too: the saw and the plane, the sack of the presents, held by its neck, and a plank, whole and as what
// is left of it once it is broken. Who paints a body needs them, and nothing in the first page does. In 3D they are in figures/solid/things.js.
export const HELD = ['hammer', 'saw', 'plane', 'sack', 'plank', 'stub'];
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
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.roundRect(-3.5, -2.6, 7.5, 5.6, 2.5); g.fill(); g.globalCompositeOperation = 'source-over';
  } },
  plane: { box: [-20, -16, 60, 28], paint(g) {
    g.fillStyle = shades(g, 0, -14, 0, 0, STEEL); // the iron, leaning back out of the mouth
    g.beginPath(); g.moveTo(10, 2); g.lineTo(3, -15); g.lineTo(7, -15.6); g.lineTo(15, 2); g.closePath(); g.fill(); edge(g);
    timber(g, -18, -1, 56, 10, 1.6); g.beginPath(); g.roundRect(-18, -1, 56, 10, 1.6); edge(g);
    timber(g, 24, -8, 6, 8, 2.5); timber(g, -13, -9, 6, 9, 2.5); // the two grips
    g.fillStyle = shades(g, 0, 8, 0, 10.6, STEEL); g.fillRect(-18, 8.4, 56, 2);
  } },
  sack: { box: [-10, -25, 65, 50], paint(g) {
    g.fillStyle = shades(g, 0, -9, 0, 9, BURLAP); g.beginPath(); g.moveTo(1, -3); g.lineTo(-7, -9); g.lineTo(-5, -4); g.lineTo(-9, 0); g.lineTo(-5, 4); g.lineTo(-7, 9); g.lineTo(1, 3); g.closePath(); g.fill(); ink(g);
    const bag = () => { g.beginPath(); g.moveTo(3, -3.5); g.bezierCurveTo(12, -7, 13, -23, 32, -23.5); g.bezierCurveTo(48, -24, 54.5, -12, 54, 1); g.bezierCurveTo(53.5, 16, 46, 23.5, 31, 23); g.bezierCurveTo(14, 22, 13, 7, 3, 3.5); g.closePath(); };
    bag(); g.fillStyle = shades(g, 0, -24, 0, 24, BURLAP); g.fill(); ink(g, 1);
    g.save(); bag(); g.clip(); g.strokeStyle = 'rgba(90, 58, 20, 0.45)'; g.lineWidth = 1.1; g.lineCap = 'round';
    for (const [y, far] of [[-14, 22], [-5, 30], [6, 28], [15, 20]]) { g.beginPath(); g.moveTo(5, y / 6); g.quadraticCurveTo(14, y * 0.7, far, y); g.stroke(); } // the folds that go to its neck
    g.fillStyle = 'rgba(255, 244, 214, 0.35)'; g.beginPath(); g.moveTo(38, -22); g.lineTo(53, -13); g.lineTo(46, -3); g.lineTo(31, -11); g.closePath(); g.fill(); // the corner of a box in it
    g.restore();
    g.fillStyle = '#b8322a'; g.beginPath(); g.moveTo(26, 2); g.lineTo(39, 4); g.lineTo(37, 16); g.lineTo(24, 14); g.closePath(); g.fill(); g.setLineDash([2, 1.6]); g.strokeStyle = '#ffe9b8'; g.lineWidth = 0.9; g.stroke(); g.setLineDash([]); // a patch
    g.fillStyle = shades(g, 0, -4, 0, 4, GOLD); g.beginPath(); g.roundRect(0, -4.4, 4, 8.8, 1.6); g.fill(); ink(g, 0.6);
  } },
  plank: { box: [-9, -6, 86, 12], paint(g) {
    timber(g, -8, -4.5, 84, 9, 0.8, PINE); g.beginPath(); g.roundRect(-8, -4.5, 84, 9, 0.8); ink(g);
    g.fillStyle = '#4a2f14'; for (const x of [48, 71]) { g.beginPath(); g.ellipse(x, 0.6, 2.2, 1.3, 0.2, 0, 2 * Math.PI); g.fill(); } // two knots
  } },
  stub: { box: [-9, -6, 46, 12], paint(g) { g.save(); broken(g, -8, 29); g.clip(); timber(g, -8, -4.5, 46, 9, 0, PINE); g.restore(); broken(g, -8, 29); ink(g); } },
});
