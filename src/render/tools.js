import { edge, shades, STEEL, timber, TOOLS } from './props.js';

// The things that are held in a hand and nowhere else, beside those of props.js, which fly and lie too: the saw and the plane. Who paints a body needs them, and nothing in the first page does. In 3D they are in figures/solid/things.js.
export const HELD = ['hammer', 'saw', 'plane'];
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
});
