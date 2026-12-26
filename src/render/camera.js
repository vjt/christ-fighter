import { getChar } from '../data/roster.js';
import { STAGE } from '../sim/constants.js';
import { createCut } from './cut.js';
import { BARS_END } from './hud.js';
import { FRAME } from './view.js';

// Depth without 3D. The camera goes sideways after the fighters. Their plane is where the hands and the boxes of the game are; everything behind it goes along with the
// camera, the more the farther it is, and what is nearer than them goes the other way.
const HORIZON = 300;  // the height on the screen (view units, y down) where the floor would end, far away
export const EYE = STAGE.FLOOR_Y - HORIZON; // units: how high the eye is over the floor
const EASE = 0.1;     // of the way left, every tick

// How far a point of the floor plane drawn at height `y` moves, for a camera at `at`. Straight lines stay
// straight, so a whole floor moves with one shear. Things that stand on the floor go with their feet.
export const floorShift = (at, y) => (at * (STAGE.FLOOR_Y - y)) / (STAGE.FLOOR_Y - HORIZON);

const CLOSE = 350;  // apart: up to here the picture is at its full size
const EDGE = 65;    // units between each of them and the side of the screen, at least
const SKY = { ends: 880, goes: 0.85 }; // where the pictures of a place end, in units from the middle of the stage, less what the shake moves them: the farthest of them ends first; and how much of the camera's way it goes
const between = (low, x, high) => Math.max(low, Math.min(high, x));

export const HIGHEST = 414; // units over the floor: in no jump does a head get higher (test/unit/camera.test.js). So far up a place is painted, before anybody has jumped

// How far up the camera looks when the top of somebody is so high, for a picture of this size: as much as his head needs to be under the bars.
const needOf = (top, size) => Math.max(0, top - (STAGE.FLOOR_Y - BARS_END) / size);

// The camera that moves away as the two do. It reads the match and never touches it; it is moved by the tick, so the frame rate does not matter.
// `far`: the size at the greatest distance, where the screen is not so wide that it would show the end of the pictures: there it is nearer. `calm`: one size, the one that holds them at any distance; only the pan is left.
// `tops(char)`: how high he gets in a jump (topsOf, crown.js), which comes with a fight: it is asked only of who is in the air.
export function createCamera({ far = 0.75, calm = () => false, tops } = {}) {
  const cut = createCut();
  let w = FRAME.W, h = FRAME.H, full = 1, zoom = 1, least = far, x = STAGE.W / 2, up = 0, fresh = true, last = 0, side = { left: 0, right: 0 }, held = null;
  const holds = (d) => w / full / (d + 2 * EDGE); // the size at which two so far apart are inside
  // As near to `at` as it may look, at this size, with both of them inside.
  const holding = (size, at, left, right) => { const half = w / full / size / 2; return between(right + EDGE - half, at, left - EDGE + half); };
  // It leaves the floor and comes back to it softly, and gets there with him: nothing is late.
  const riseOf = ({ charId, y }, size) => { if (!(y > 0)) return 0; const { apex, crown } = tops(getChar(charId)); return needOf(apex + crown, size) * Math.min(1, y / apex) ** 2; };
  const still = () => Math.max(least, Math.min(1, holds(STAGE.APART))), sizeOf = (shot) => Math.max(least, shot.zoom);
  // The ends of the stage win: they come in as far as the picture at its full size does, or as the controls that are over them, so that who fights in a corner is not under a thumb.
  const middle = (size, at) => {
    const low = (w / 2 - side.left) / (full * size), high = STAGE.W - (w / 2 - side.right) / (full * size);
    return low > high ? (low + high) / 2 : between(low, at, high);
  };
  // The flat view, as the renderer of the game has it. The line of the floor is always at the same height, but for a jump: `rise` units lower.
  function viewOf(size, at, rise) {
    const scale = full * size, floor = (h - FRAME.H * full) / 2 + STAGE.FLOOR_Y * full;
    return { scale, offX: w / 2 - at * scale, offY: floor - (STAGE.FLOOR_Y - rise) * scale, floor: STAGE.FLOOR_Y, zoom: size };
  }
  const seen = () => { if (!held) return viewOf(zoom, x, up); const size = sizeOf(held); return viewOf(size, middle(size, held.x), held.rise); };
  return {
    get zoom() { return zoom; },
    get x() { return x; }, // what is in the middle of the screen
    get rise() { return up; }, // units the floor is lower for who is in the air
    // `covered`: how much of the screen the controls cover on each side, in its pixels
    resize(width, height, covered = { left: 0, right: 0 }) {
      w = width; h = height; full = Math.min(w / FRAME.W, h / FRAME.H);
      const band = (w - FRAME.W * full) / 2; side = { left: Math.max(band, covered.left), right: Math.max(band, covered.right) };
      least = Math.max(far, (SKY.goes * w / 2 + (1 - SKY.goes) * Math.max(side.left, side.right)) / full / (SKY.ends - (1 - SKY.goes) * STAGE.W / 2));
    },
    cut() { fresh = true; }, // a new fight starts in place
    // A shot of its own, `{ zoom, x, rise }`, for as long as it is given; null: where the two are. It goes on following them underneath, so it comes back to the right place.
    hold(shot) { held = shot; },
    // A shot that goes in on one of the two, only as far as the other one stays inside.
    keep(shot, { fighters: [{ x: a }, { x: b }] }) { shot.zoom = Math.min(shot.zoom, holds(Math.abs(a - b))); shot.x = holding(shot.zoom, shot.x, Math.min(a, b), Math.max(a, b)); return shot; },
    tick({ fighters }) {
      const at = fighters.map((f) => f.x), left = Math.min(...at), right = Math.max(...at), apart = right - left;
      const ease = fresh ? 1 : EASE, most = Math.max(1, least);
      const goal = most - (most - least) * between(0, (apart - CLOSE) / (STAGE.APART - CLOSE), 1);
      zoom = calm() ? still() : Math.min(holds(apart), zoom + (goal - zoom) * ease);
      x += ((left + right) / 2 - x) * ease; fresh = false;
      x = middle(zoom, holding(zoom, x, left, right));
      up = Math.max(...fighters.map((f) => riseOf(f, zoom)));
    },
    // The view of the stage for this state of the match, after all the ticks since the last one it was asked for. `fighters`: where they are shown, if it is not where they are.
    follow(state, fighters = state.fighters) {
      if (cut(state)) { fresh = true; this.tick({ fighters }); } else for (let n = state.tick - last; n > 0; n--) this.tick({ fighters });
      last = state.tick; return seen();
    },
    view: seen,
    // For the painted stable: how far it is from the middle of the stage, and the views at the ends of its way.
    look: () => (held ? middle(sizeOf(held), held.x) : x) - STAGE.W / 2,
    sights() {
      return [Math.max(1, least), least].flatMap((size) => [0, needOf(HIGHEST, size)].flatMap((rise) => [0, STAGE.W].map((end) => {
        const at = middle(size, end); return { view: viewOf(size, at, rise), at: at - STAGE.W / 2 };
      })));
    },
  };
}
