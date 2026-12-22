import { IN } from '../sim/constants.js';

export const KEYMAP = {
  KeyA: IN.LEFT, ArrowLeft: IN.LEFT,
  KeyD: IN.RIGHT, ArrowRight: IN.RIGHT,
  KeyW: IN.UP, ArrowUp: IN.UP,
  KeyS: IN.DOWN, ArrowDown: IN.DOWN,
  KeyJ: IN.LIGHT, KeyZ: IN.LIGHT,                 // high light
  KeyK: IN.HEAVY, KeyX: IN.HEAVY,                 // high heavy
  KeyN: IN.LOW_LIGHT, KeyC: IN.LOW_LIGHT,         // low light
  KeyM: IN.LOW_HEAVY, KeyV: IN.LOW_HEAVY,         // low heavy
  KeyL: IN.SPECIAL,                               // the neutral special
  Space: IN.SUPER, KeyB: IN.SUPER,
};
const DIRS = IN.LEFT | IN.RIGHT | IN.UP | IN.DOWN;
const BLOCKED = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);

export function createKeyboard(target) {
  const down = new Set();
  let pending = 0;
  // Directions that count on the next poll even if their key is up by then: one tapped for less than a frame, and one
  // that was down when a button was pressed. Which special comes out is decided by the press.
  let latched = 0;
  const now = () => { let held = 0; for (const c of down) held |= KEYMAP[c]; return held; };
  target.addEventListener('keydown', (e) => {
    const bit = KEYMAP[e.code];
    if (bit === undefined) return;
    if (BLOCKED.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (bit & DIRS) { down.add(e.code); latched |= bit; }
    else { pending |= bit; latched |= now(); }
  });
  target.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code] === undefined) return;
    if (BLOCKED.has(e.code)) e.preventDefault();
    down.delete(e.code);
  });
  return {
    poll() {
      const held = latched | now();
      latched = 0;
      const pulses = pending;
      pending = 0;
      return { held, pulses };
    },
    releaseAll() { down.clear(); pending = 0; latched = 0; },
  };
}
