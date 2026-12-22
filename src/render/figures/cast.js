import { getChar } from '../../data/roster.js';
import { bonesOf } from '../body.js';

// Who draws the bodies of a match. Each way of drawing them is a file here, and has the same three things; what is above does not know which one it is.
//   load(ids)                          asks for the pictures or the models of these characters; `count()` and `ready()` say how far they are
//   floor(ctx, view, cast, lamps)      their shadows, before the dust and what lies on the floor
//   draw(ctx, view, cast, lamps, state, { debug })     the bodies, with what they hold
//   sheet                              the canvas of its own that they are on, if it has one: painted.js draws on the `ctx` it is given, solid.js on its sheet
// `lamps`: where the lanterns hang, { x, y } in view units, y down. `cast`: from here, one for each who is shown.

// `actors`: the fighters, where they are drawn; `poses`: from motion.js; `armored(i)`: he has just taken a hit without flinching; `wins(f)`: he is in the pose of who has won.
export function castOf(actors, poses, armored = () => false, wins = () => false) {
  return actors.map((f, i) => {
    const char = getChar(f.charId), pose = poses[i], size = char.stats.h / 200;
    // `body`: him, the way his body is turned: in some poses he turns his back
    return { f, char, pose, size, bones: bonesOf(char, pose, size, f.y), body: pose.flip ? { ...f, facing: -f.facing } : f, armored: armored(i), wins: wins(f) };
  });
}
