import { getChar } from '../../data/roster.js';
import { girthOf } from '../body.js';
import { castShadow, drawSpot, traceBody } from '../lighting.js';
import { createLoose } from '../loose.js';
import { artCount, artReady, loadArt } from '../skin-cutout.js';
import { drawFighter, footprint } from '../skin-dummy.js';

// The bodies painted on the canvas, piece by piece (cast.js says what is asked of them). They know one lantern: the one nearer to the middle of the two.
function nearest(lamps, cast) {
  const middle = cast.reduce((sum, { f }) => sum + f.x, 0) / cast.length;
  return lamps.reduce((a, b) => (Math.abs(b.x - middle) < Math.abs(a.x - middle) ? b : a));
}

export function createPainted({ calm = () => false } = {}) {
  const loose = createLoose({ calm });
  return {
    load(ids) { loadArt(Object.fromEntries(ids.map((id) => [id, getChar(id).skin.fx]))); },
    count: artCount, ready: artReady,
    floor(ctx, view, cast, lamps) {
      const lamp = nearest(lamps, cast);
      for (const { f, char, pose, size, bones, body } of cast) {
        const on = footprint(body, bones);
        castShadow(ctx, view, lamp, f.x, f.action === 'boxed' ? (g) => g.rect(on.l, on.up, on.r - on.l, on.r - on.l)
          : (g) => traceBody(g, body, bones, girthOf(char, pose, size)));
        drawSpot(ctx, view, on);
      }
    },
    draw(ctx, view, cast, lamps, state, { debug = false } = {}) {
      const { x, y } = nearest(lamps, cast), lamp = { sx: view.offX + x * view.scale, sy: view.offY + y * view.scale };
      const swings = cast.map(({ body, bones, size }) => loose.swing(state, body, bones, size));
      const show = (i, part) => drawFighter(ctx, view, cast[i].f, state, { debug, pose: cast[i].pose, swing: swings[i], lamp, armored: cast[i].armored, part });
      if (cast.length === 1) { show(0); return; }
      // who strikes is in front: a fist or a tool is not behind the one it lands on
      const strikes = (i) => cast[i].f.action === 'attack', [back, front] = strikes(0) && !strikes(1) ? [1, 0] : [0, 1];
      const coils = cast[back].f.held && cast[front].pose.tail; // the end of her tail goes round behind him
      if (coils) show(front, 'behind');
      show(back); show(front, coils ? 'front' : 'whole');
    },
  };
}
