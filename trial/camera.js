import { STAGE } from '../src/sim/constants.js';

// The camera that moves away as the two do, and the stage it needs. It reads the match and never
// touches it; it is moved by the tick, so the frame rate does not matter.
export const WIDE = { W: 1600, WALL_R: 1550, START_X: [650, 950], APART: 1150 };
const FRAME = 960, HIGH = 540; // units: the picture of the game at its full size; a wider screen shows more at the sides
const CLOSE = 350;  // apart: up to here the picture is at its full size
const EDGE = 65;    // units between each of them and the side of the screen, at least
const EASE = 0.1;   // of the way left, every tick
const between = (low, x, high) => Math.max(low, Math.min(high, x));

// `far`: the size at the greatest distance. `calm`: one size, the one that holds them at any distance; only the pan is left.
export function createCamera({ far = 0.75, calm = () => false } = {}) {
  let w = FRAME, h = HIGH, full = 1, zoom = 1, x = STAGE.W / 2, fresh = true;
  const holds = (d) => w / full / (d + 2 * EDGE); // the size at which two so far apart are inside
  const still = () => Math.min(1, holds(STAGE.APART));
  const middle = (size, at) => { const frame = Math.min(FRAME / size, STAGE.W) / 2; return between(frame, at, STAGE.W - frame); }; // the ends of the stage win
  // The flat view, as the renderer of the game has it. The line of the floor is always at the same height.
  function viewOf(size, at) {
    const scale = full * size, floor = (h - HIGH * full) / 2 + STAGE.FLOOR_Y * full;
    return { scale, offX: w / 2 - at * scale, offY: floor - STAGE.FLOOR_Y * scale, floor: STAGE.FLOOR_Y, zoom: size };
  }
  return {
    get zoom() { return zoom; },
    get x() { return x; }, // what is in the middle of the screen
    resize(width, height) { w = width; h = height; full = Math.min(w / FRAME, h / HIGH); },
    cut() { fresh = true; }, // a new fight starts in place
    tick(state) {
      const at = state.fighters.map((f) => f.x), left = Math.min(...at), right = Math.max(...at), apart = right - left;
      const ease = fresh ? 1 : EASE;
      const goal = 1 - (1 - far) * between(0, (apart - CLOSE) / (STAGE.APART - CLOSE), 1);
      zoom = calm() ? still() : Math.min(holds(apart), zoom + (goal - zoom) * ease);
      x += ((left + right) / 2 - x) * ease; fresh = false;
      const half = w / full / zoom / 2;
      x = middle(zoom, between(right + EDGE - half, x, left - EDGE + half));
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
