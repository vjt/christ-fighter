import { girthOf } from '../body.js';
import { castShadow, drawSpot, nearest, traceBody } from '../lighting.js';
import { aboutMiddle } from '../view.js';
import { createLoose } from '../loose.js';
import { artCount, artReady, askArt, cameArt, hasArt, isDouble, keepArt, loadArt, lostArt, partOfArt } from '../skin-cutout.js';
import { drawFighter, footprint } from '../skin-dummy.js';

// The bodies painted on the canvas, piece by piece (cast.js says what is asked of them). They know one lantern: the one nearer to the middle of the two.
const lampOf = (lamps, cast) => nearest(lamps, cast.reduce((sum, { f }) => sum + f.x, 0) / cast.length);

// The shadows of the cast, flat on the floor, and the dark spot under them.
export function flatShadows(ctx, view, cast, lamps) {
  const lamp = lampOf(lamps, cast);
  for (const one of cast.filter((x) => !x.gone)) {
    const { f, char, pose, size, bones, body } = one;
    castShadow(ctx, view, lamp, f.x, (g) => {
      const trace = () => traceBody(g, body, bones, girthOf(char, pose, size)); if (!f.turn) { trace(); return; }
      g.save(); aboutMiddle(g, f.x, f.y + char.stats.h / 2, -f.turn * f.facing); trace(); g.restore();
    }, f.y < 0);
    drawSpot(ctx, view, footprint(one));
  }
}

// `then()`: see loadArt().
export function createPainted({ calm = () => false, then = () => {} } = {}) {
  const loose = createLoose({ calm }), me = {};
  return {
    load(ids, first) { loadArt(me, ids, first, then); }, again: askArt, came: cameArt, keep(pairs) { keepArt(me, pairs); }, lost: lostArt, part: partOfArt,
    has: (ids) => ids.every((id) => hasArt(id, isDouble(ids))),
    count: artCount, ready: artReady,
    floor: flatShadows,
    draw(ctx, view, cast, lamps, state, { debug = false, doubles = [] } = {}) {
      const { x, y } = lampOf(lamps, cast), lamp = { sx: view.offX + x * view.scale, sy: view.offY + y * view.scale };
      const swings = cast.map(({ body, bones, size }) => loose.swing(state, body, bones, size));
      const show = (i, part) => !cast[i].gone && drawFighter(ctx, view, cast[i], { debug, swing: swings[i], lamp, part });
      for (const one of doubles) drawFighter(ctx, view, one, { swing: swings[one.of] });
      if (cast.length === 1) { show(0); return; }
      // who strikes is in front: a fist or a tool is not behind the one it lands on; but a scene may say who
      const strikes = (i) => cast[i].f.action === 'attack', said = cast.findIndex(({ f }) => f.front), front = said >= 0 ? said : strikes(0) && !strikes(1) ? 0 : 1, back = 1 - front;
      const coils = cast[back].f.held && cast[front].pose.tail; // the end of her tail goes round behind him
      if (coils) show(front, 'behind');
      show(back); show(front, coils ? 'front' : 'whole');
    },
  };
}
