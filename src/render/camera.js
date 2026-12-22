import { STAGE } from '../sim/constants.js';
import { createCut } from './cut.js';

// Depth without 3D. The camera slides sideways after the
// fighters. Their plane stays still on the screen; everything behind it goes along with the camera, the more
// the farther it is, and what is nearer than them goes the other way.
const GAIN = 0.1;     // units the camera moves for one of the fighters
const EASE = 0.1;     // of the way left, every tick
const HORIZON = 300;  // the height on the screen (view units, y down) where the floor would end, far away
const MID = STAGE.W / 2;
export const EYE = STAGE.FLOOR_Y - HORIZON; // units: how high the eye is over the floor

export const REACH = GAIN * (MID - STAGE.WALL_L); // the farthest the camera goes, either way

// How far a point of the floor plane drawn at height `y` moves, for a camera at `at`. Straight lines stay
// straight, so a whole floor moves with one shear. Things that stand on the floor go with their feet.
export const floorShift = (at, y) => (at * (STAGE.FLOOR_Y - y)) / (STAGE.FLOOR_Y - HORIZON);

// Eases to the middle between the fighters. Counts in match ticks. `calm`: it does not move at all.
export function createCamera({ calm = () => false } = {}) {
  const cut = createCut();
  let tick = 0, at = 0;
  return {
    look(state) {
      const [a, b] = state.fighters, target = GAIN * ((a.x + b.x) / 2 - MID);
      if (cut(state)) at = target; else at += (target - at) * (1 - (1 - EASE) ** Math.max(0, state.tick - tick));
      tick = state.tick;
      return calm() ? 0 : at;
    },
    // `view` with the camera at the two ends of its way: what must have been painted.
    sights: (view) => [-REACH, REACH].map((at) => ({ view, at })),
  };
}
