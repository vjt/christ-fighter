import { createEffects } from './effects.js';
import { drawHearths, drawSoot } from './chimney.js';
import { createGlory } from './glory.js';
import { castDoubles, castOf } from './figures/cast.js';
import { topsOf } from './crown.js';
import { createMotion } from './motion.js';
import { getChar } from '../data/roster.js';
import { createStars } from './stars.js';
import { createHands, whereHit } from './grab.js';
import { createInCroce } from './in-croce.js';
import { colorOf } from './palette.js';
import { drawHazard, drawProjectile, isOver } from './props.js';
import { drawRosary } from './rosary.js';
import { createOwn } from './own/index.js';

export { createPainted } from './figures/painted.js';

// What a fight has more than a scene at rest: the bodies, how they stand and move, and who draws the painted ones, the marks of the blows and the blood, what flies and what lies on the floor, the hands of a throw, the stars, the glory, the hearths and the soot, the cross.
// It is not in the first page (late.js): the renderer draws a scene at rest until it is here, and no fight begins before.
// `calm()`: less motion is wanted; `reach(state, i)`: how far the arms of fighter i go, if the one who draws the bodies knows.
export function createFight({ calm, reach }) {
  const effects = createEffects({ calm }), hands = createHands(), stars = createStars({ calm }), glory = createGlory({ calm }), cross = createInCroce(reach), own = createOwn({ calm }), motion = createMotion();
  const lying = (ctx, scene, state, over) => { for (const z of state.hazards) if (isOver(z) === over) drawHazard(ctx, scene, z, colorOf(state, z.owner), { from: state.fighters[z.owner], calm: calm() }); };
  return {
    // Before a frame is drawn, and for each thing that happened since the last one.
    watch(state) { effects.watch(state); },
    note(e, state) { effects.add(whereHit(e, state), state); cross.note(e, state, effects); own.note(e, state); },
    bleed: effects.bleed, // a little blood where a scene of the look asks for it (finishers.js)
    // The fighters as the scene wants them; and of those, who is drawn where while one is in the hands of the other.
    placed: (state) => cross.cast(state),
    held: (state, placed) => hands(state, placed),
    // The bodies of `actors`, each in the pose of what he does, and the doubles of those (figures/cast.js); and how high somebody gets in a jump, for the camera.
    cast: (state, actors, { wins, flash }) => castOf(state, actors, actors.map((f) => motion.pose(state, f, getChar(f.charId), { win: wins(f) })), { wins, flash }),
    doubles: (state, cast) => castDoubles(state, cast, own.others(state)), // the second bodies that are drawn as he is, too
    tops: topsOf,
    // What it draws, in the order of the scene: on the floor, behind the bodies, in front of them, and over all that is in the scene.
    floor(ctx, scene, state) { effects.drawFloor(ctx, scene, state.tick); },
    behind(ctx, scene, state, cast, lamps) { lying(ctx, scene, state, false); cross.behind(ctx, scene, state, lamps); glory.behind(ctx, scene, state, cast); drawHearths(ctx, scene, state, calm()); },
    front(ctx, scene, state, cast, winner) {
      lying(ctx, scene, state, true); drawRosary(ctx, scene, cast); own.draw(ctx, scene, state, cast); glory.front(ctx, scene, state, cast); drawSoot(ctx, scene, state, calm());
      if (cross.isOn(state)) cross.front(ctx, scene, state, cast[1 - winner].f, cast[1 - winner].bones);
      for (const p of state.projectiles) drawProjectile(ctx, scene, p, colorOf(state, p.owner));
    },
    over(ctx, scene, state) { effects.drawHits(ctx, scene, state.tick); stars(ctx, scene, state); },
  };
}
