import { getChar } from '../../data/roster.js';
import { girthOf } from '../body.js';
import { castShadow, drawSpot, nearest, traceBody } from '../lighting.js';
import { createLoose } from '../loose.js';
import { artCount, artReady, loadArt, paint } from '../skin-cutout.js';
import { drawFighter, footprint } from '../skin-dummy.js';

// The bodies painted on the canvas, piece by piece (cast.js says what is asked of them). They know one lantern: the one nearer to the middle of the two.
const lampOf = (lamps, cast) => nearest(lamps, cast.reduce((sum, { f }) => sum + f.x, 0) / cast.length);

// The shadows of `some` of the cast, flat on the floor, and the dark spot under them.
export function flatShadows(ctx, view, cast, lamps, some = () => true) {
  const lamp = lampOf(lamps, cast);
  for (const one of cast.filter((x) => !x.gone && some(x))) {
    const { f, char, pose, size, bones, body, box } = one, on = footprint(one);
    castShadow(ctx, view, lamp, f.x, box ? (g) => g.rect(on.l, on.up, on.r - on.l, on.r - on.l) : (g) => traceBody(g, body, bones, girthOf(char, pose, size)));
    drawSpot(ctx, view, on);
  }
}

export function createPainted({ calm = () => false } = {}) {
  const loose = createLoose({ calm });
  return {
    load(ids) { loadArt(Object.fromEntries(ids.map((id) => [id, getChar(id).skin.fx]))); },
    count: artCount, ready: artReady,
    floor: flatShadows,
    draw(ctx, view, cast, lamps, state, { debug = false, doubles = [] } = {}) {
      const { x, y } = lampOf(lamps, cast), lamp = { sx: view.offX + x * view.scale, sy: view.offY + y * view.scale };
      const swings = cast.map(({ body, bones, size }) => loose.swing(state, body, bones, size));
      const show = (i, part) => !cast[i].gone && drawFighter(ctx, view, cast[i], { debug, swing: swings[i], lamp, part });
      for (const one of cast) if (one.calls) paint(one.char.id, one.other); // while he calls them, not on the tick when they are there
      for (const one of doubles) drawFighter(ctx, view, one, { swing: swings[one.of] });
      if (cast.length === 1) { show(0); return; }
      // who strikes is in front: a fist or a tool is not behind the one it lands on
      const strikes = (i) => cast[i].f.action === 'attack', [back, front] = strikes(0) && !strikes(1) ? [1, 0] : [0, 1];
      const coils = cast[back].f.held && cast[front].pose.tail; // the end of her tail goes round behind him
      if (coils) show(front, 'behind');
      show(back); show(front, coils ? 'front' : 'whole');
    },
  };
}
