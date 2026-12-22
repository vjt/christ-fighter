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
  return {
    get zoom() { return zoom; },
    get x() { return x; }, // what is in the middle of the screen
    resize(width, height) { w = width; h = height; full = Math.min(w / FRAME, h / HIGH); },
    cut() { fresh = true; }, // a new fight starts in place
    tick(state) {
      const at = state.fighters.map((f) => f.x), left = Math.min(...at), right = Math.max(...at), apart = right - left;
      const seen = w / full, holds = (d) => seen / (d + 2 * EDGE), ease = fresh ? 1 : EASE; // `holds`: the size at which two so far apart are inside
      const goal = 1 - (1 - far) * between(0, (apart - CLOSE) / (STAGE.APART - CLOSE), 1);
      zoom = calm() ? Math.min(1, holds(STAGE.APART)) : Math.min(holds(apart), zoom + (goal - zoom) * ease);
      x += ((left + right) / 2 - x) * ease; fresh = false;
      const half = seen / zoom / 2, frame = Math.min(FRAME / zoom, STAGE.W) / 2;
      x = between(right + EDGE - half, x, left - EDGE + half);
      x = between(frame, x, STAGE.W - frame); // the ends of the stage win
    },
    // The flat view, as the renderer of the game has it. The line of the floor is always at the same height.
    view() {
      const scale = full * zoom, floor = (h - HIGH * full) / 2 + STAGE.FLOOR_Y * full;
      return { scale, offX: w / 2 - x * scale, offY: floor - STAGE.FLOOR_Y * scale, floor: STAGE.FLOOR_Y, zoom };
    },
  };
}
