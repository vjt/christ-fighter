import { IN, SWIPE_MS } from '../sim/constants.js';
import { hitTest } from './touch-layout.js';
import { stickBits } from './stick.js';

const BUTTON_BIT = { light: IN.LIGHT, heavy: IN.HEAVY, lowLight: IN.LOW_LIGHT, lowHeavy: IN.LOW_HEAVY, quick: IN.LIGHT | IN.LOW_LIGHT, strong: IN.HEAVY | IN.LOW_HEAVY, super: IN.SUPER }; // fire on down
export const swipeDist = (D) => Math.max(28, 0.4 * D);
const SWIPERS = new Set(['light', 'heavy', 'lowLight', 'lowHeavy', 'quick', 'strong', 'super', 'swipe']);

// Pointer events in, held bits and pulses out. No DOM, no clock: t is always supplied.
// A pointer's role is decided once on `down` and never changes.
export function createGestures(getLayout) {
  const pointers = new Map(); // id -> { role: 'stick' | 'inert' | button name }
  let owner = null;
  let stick = null; // { dx, dy }: the thumb relative to the fixed centre, clamped to the ring
  let latched = 0;
  let finishMode = false; // during the finisher every new finger is a press, wherever it lands but on the pause

  function forget(id) {
    if (!pointers.has(id)) return;
    pointers.delete(id);
    if (id === owner) { owner = null; stick = null; }
  }

  // the stick is fixed: the direction is the thumb's offset from the ring centre, whatever
  // part of the zone the finger landed on
  function aim(x, y) {
    const { stick: S } = getLayout();
    let dx = x - S.center.cx, dy = y - S.center.cy;
    const len = Math.hypot(dx, dy);
    if (len > S.radius) { const k = S.radius / len; dx *= k; dy *= k; }
    stick.dx = dx; stick.dy = dy;
  }

  return {
    down(id, x, y, t = 0) {
      if (pointers.has(id)) return;
      const hit = hitTest(getLayout(), x, y);
      if (finishMode && hit !== 'pause') {
        latched |= IN.LIGHT;
        pointers.set(id, { role: hit in BUTTON_BIT ? hit : 'tap', swiped: true }); // and never a swipe
      } else if (hit === 'stick' && owner === null) {
        owner = id;
        stick = { dx: 0, dy: 0 };
        pointers.set(id, { role: 'stick' });
        aim(x, y);
      } else if (hit in BUTTON_BIT) {
        latched |= BUTTON_BIT[hit];
        pointers.set(id, { role: hit, x0: x, y0: y, t0: t, on: getLayout(), swiped: false });
      } else if (hit === 'swipe') {
        // a swipe from anywhere on the right side is a directional special; a tap does nothing
        pointers.set(id, { role: hit, x0: x, y0: y, t0: t, on: getLayout(), swiped: false });
      } else {
        pointers.set(id, { role: 'inert' });
      }
    },
    move(id, x, y, t = 0) {
      const p = pointers.get(id);
      if (p && SWIPERS.has(p.role) && !p.swiped && p.on === getLayout() && t - p.t0 <= SWIPE_MS) { // the bars of a browser move the page under the finger: that is no swipe
        const dx = x - p.x0, dy = y - p.y0;
        if (Math.hypot(dx, dy) >= swipeDist(getLayout().D)) {
          p.swiped = true;
          const bit = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? IN.SW_RIGHT : IN.SW_LEFT) : (dy < 0 ? IN.SW_UP : IN.SW_DOWN);
          latched |= IN.SPECIAL | bit;
        }
      }
      if (id !== owner || !stick) return;
      aim(x, y);
    },
    up(id) { forget(id); },
    cancel(id) { forget(id); },
    setFinishMode(on) { finishMode = !!on; },
    releaseAll() { pointers.clear(); owner = null; stick = null; latched = 0; },
    poll() {
      const held = stick ? stickBits(stick.dx, stick.dy, getLayout().stick.radius) : 0;
      const pulses = latched;
      latched = 0;
      return { held, pulses };
    },
    view() {
      const pressed = { light: false, heavy: false, lowLight: false, lowHeavy: false, super: false };
      for (const { role } of pointers.values()) { if (role in pressed) pressed[role] = true; if (role === 'quick') pressed.light = pressed.lowLight = true; if (role === 'strong') pressed.heavy = pressed.lowHeavy = true; }
      return { stick: stick ? { ...stick } : null, pressed };
    },
  };
}
