import { STAGE } from '../sim/constants.js';
import { createCut } from './cut.js';
import { FRAME } from './view.js';

// Depth without 3D. The camera goes sideways after the fighters. Their plane is where the hands and the boxes of the game are; everything behind it goes along with the
// camera, the more the farther it is, and what is nearer than them goes the other way.
const HORIZON = 300;  // the height on the screen (view units, y down) where the floor would end, far away
export const EYE = STAGE.FLOOR_Y - HORIZON; // units: how high the eye is over the floor
const EASE = 0.1;     // of the way left, every tick

// How far a point of the floor plane drawn at height `y` moves, for a camera at `at`. Straight lines stay
// straight, so a whole floor moves with one shear. Things that stand on the floor go with their feet.
export const floorShift = (at, y) => (at * (STAGE.FLOOR_Y - y)) / (STAGE.FLOOR_Y - HORIZON);

// --- the wide stage ---
const CLOSE = 350;  // apart: up to here the picture is at its full size
const EDGE = 65;    // units between each of them and the side of the screen, at least
const between = (low, x, high) => Math.max(low, Math.min(high, x));

// The camera that moves away as the two do. It reads the match and never touches it; it is moved by the tick, so the frame rate does not matter.
// `far`: the size at the greatest distance. `calm`: one size, the one that holds them at any distance; only the pan is left.
export function createCamera({ far = 0.75, calm = () => false } = {}) {
  const cut = createCut();
  let w = FRAME.W, h = FRAME.H, full = 1, zoom = 1, x = STAGE.W / 2, fresh = true, last = 0;
  const holds = (d) => w / full / (d + 2 * EDGE); // the size at which two so far apart are inside
  const still = () => Math.min(1, holds(STAGE.APART));
  const middle = (size, at) => { const frame = Math.min(FRAME.W / size, STAGE.W) / 2; return between(frame, at, STAGE.W - frame); }; // the ends of the stage win
  // The flat view, as the renderer of the game has it. The line of the floor is always at the same height.
  function viewOf(size, at) {
    const scale = full * size, floor = (h - FRAME.H * full) / 2 + STAGE.FLOOR_Y * full;
    return { scale, offX: w / 2 - at * scale, offY: floor - STAGE.FLOOR_Y * scale, floor: STAGE.FLOOR_Y, zoom: size };
  }
  return {
    get zoom() { return zoom; },
    get x() { return x; }, // what is in the middle of the screen
    resize(width, height) { w = width; h = height; full = Math.min(w / FRAME.W, h / FRAME.H); },
    cut() { fresh = true; }, // a new fight starts in place
    tick({ fighters }) {
      const at = fighters.map((f) => f.x), left = Math.min(...at), right = Math.max(...at), apart = right - left;
      const ease = fresh ? 1 : EASE;
      const goal = 1 - (1 - far) * between(0, (apart - CLOSE) / (STAGE.APART - CLOSE), 1);
      zoom = calm() ? still() : Math.min(holds(apart), zoom + (goal - zoom) * ease);
      x += ((left + right) / 2 - x) * ease; fresh = false;
      const half = w / full / zoom / 2;
      x = middle(zoom, between(right + EDGE - half, x, left - EDGE + half));
    },
    // The view of the stage for this state of the match, after all the ticks since the last one it was asked for. `fighters`: where they are shown, if it is not where they are.
    follow(state, fighters = state.fighters) {
      if (cut(state)) { fresh = true; this.tick({ fighters }); } else for (let n = state.tick - last; n > 0; n--) this.tick({ fighters });
      last = state.tick; return viewOf(zoom, x);
    },
    view: () => viewOf(zoom, x),
    // For the painted stable: how far it is from the middle of the stage, and the views at the ends of its way.
    look: () => x - STAGE.W / 2,
    sights() {
      const least = Math.min(far, still());
      return [1, least].flatMap((size) => [0, STAGE.W].map((end) => { const at = middle(size, end); return { view: viewOf(size, at), at: at - STAGE.W / 2 }; }));
    },
  };
}

// --- the stage of today, one screen wide: the line of the fighters stays still, and what is behind them slides ---
const GAIN = 0.1;     // units the camera moves for one of the fighters
const MID = STAGE.W / 2;
export const REACH = GAIN * (MID - STAGE.WALL_L); // the farthest the camera goes, either way
// Eases to the middle between the fighters. Counts in match ticks. `calm`: it does not move at all.
export function createSlide({ calm = () => false } = {}) {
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
