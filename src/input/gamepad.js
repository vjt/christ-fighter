import { IN } from '../sim/constants.js';

// Standard mapping. The four face buttons are the four attack buttons laid out like the touch square:
// top Y (3) high heavy, left X (2) high light, right B (1) low light, bottom A (0) low heavy.
// L1 (4) is the neutral special, L2 (6) the two quick ones at once, the throw: they are across from each other, too far for one thumb.
// R1/R2 (5, 7) are the super, Start (9) pauses.
export const PULSES = [[2, IN.LIGHT], [3, IN.HEAVY], [1, IN.LOW_LIGHT], [0, IN.LOW_HEAVY],
  [4, IN.SPECIAL], [6, IN.LIGHT | IN.LOW_LIGHT], [5, IN.SUPER], [7, IN.SUPER]];
export const PAUSE_BUTTON = 9;

const down = (b) => !!b && (b.pressed === true || b.value > 0.5);

// Pure. `prevPressed` is the array of pressed flags of the last poll (or undefined).
export function padToInput(pad, prevPressed = []) {
  if (!pad) return { held: 0, pulses: 0, pause: false, pressed: [] };
  const b = pad.buttons || [];
  const pressed = b.map(down);
  const rising = (i) => pressed[i] && !prevPressed[i];
  let held = 0;
  const ax = (pad.axes && pad.axes[0]) || 0, ay = (pad.axes && pad.axes[1]) || 0;
  if (ax < -0.35 || pressed[14]) held |= IN.LEFT;
  if (ax > 0.35 || pressed[15]) held |= IN.RIGHT;
  if (ay < -0.5 || pressed[12]) held |= IN.UP;
  if (ay > 0.5 || pressed[13]) held |= IN.DOWN;
  let pulses = 0;
  for (const [i, bit] of PULSES) if (rising(i)) pulses |= bit;
  return { held, pulses, pause: !!rising(PAUSE_BUTTON), pressed };
}

// getPads: () => array-like of pads or nulls (navigator.getGamepads). The first non-null pad is used. `used(id)`: called when something of it is pressed or held.
export function createGamepad(getPads, used = () => {}) {
  let prev = [];
  let pausePending = false;
  return {
    poll() {
      const list = getPads() || [];
      let pad = null;
      for (let i = 0; i < list.length; i++) if (list[i]) { pad = list[i]; break; }
      const r = padToInput(pad, prev);
      prev = r.pressed;
      if (r.pause) pausePending = true;
      if (r.held || r.pulses || r.pause) used(pad.id ?? '');
      return { held: r.held, pulses: r.pulses };
    },
    takePause() { const p = pausePending; pausePending = false; return p; },
    releaseAll() { pausePending = false; }, // a button still down is not a new press
  };
}
