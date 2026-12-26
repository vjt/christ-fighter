import { createLoose } from '../loose.js';
import { drawFighter } from '../skin-dummy.js';
import { flatShadows, lampOf } from './shadows.js';

// The bodies painted on the canvas, piece by piece (cast.js says what is asked of them). They are of a fight: the title has a picture of its two. `art`: the pieces (createArt()), mannequins without.
export function createPainted({ calm = () => false, art = null } = {}) {
  const loose = createLoose({ calm });
  return {
    floor: flatShadows,
    draw(ctx, view, cast, lamps, state, { debug = false, doubles = [] } = {}) {
      const { x, y } = lampOf(lamps, cast), lamp = { sx: view.offX + x * view.scale, sy: view.offY + y * view.scale };
      const swings = cast.map(({ body, bones, size }) => loose.swing(state, body, bones, size));
      const show = (i, part) => !cast[i].gone && drawFighter(ctx, view, cast[i], { art, debug, swing: swings[i], lamp, part });
      const again = (others) => { for (const one of doubles) if (!!one.other === others) drawFighter(ctx, view, one, { art, swing: swings[one.of] }); };
      again(false); if (cast.length === 1) { show(0); return; }
      // who strikes is in front: a fist or a tool is not behind the one it lands on; but a scene may say who
      const strikes = (i) => cast[i].f.action === 'attack', said = cast.findIndex(({ f }) => f.front), front = said >= 0 ? said : strikes(0) && !strikes(1) ? 0 : 1, back = 1 - front;
      const [behind, before] = !cast[back].f.held ? [] : cast[front].pose.tail ? ['behind', 'front'] : cast[front].f.astride ? ['far', 'near'] : []; // the end of her tail goes round behind him, and so does a leg
      if (behind) show(front, behind);
      show(back); show(front, before); again(true);
    },
  };
}
