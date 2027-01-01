import { IN } from '../sim/constants.js';

// Standard mapping. The four face buttons are the four attack buttons laid out like the touch square:
// top Y (3) high heavy, left X (2) high light, right B (1) low light, bottom A (0) low heavy.
// L1 (4) is the neutral special, R1 (5) the super. L2 (6) is the two quick ones at once, the throw, and R2 (7) the two strong ones, the Trasfigurazione: they are across from
// each other, too far for one thumb. Start (9) pauses.
export const PULSES = [[2, IN.LIGHT], [3, IN.HEAVY], [1, IN.LOW_LIGHT], [0, IN.LOW_HEAVY],
  [4, IN.SPECIAL], [6, IN.LIGHT | IN.LOW_LIGHT], [5, IN.SUPER], [7, IN.HEAVY | IN.LOW_HEAVY]];
export const PAUSE_BUTTON = 9;
const DPAD = [12, 13, 14, 15], BACK = 1; // the right one of the four: on the pages it goes back, as on a console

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

// getPads: () => array-like of pads or nulls (navigator.getGamepads). The one that plays is the one of which a button went down last: the first of the list may be somebody else's, or
// a thing that is no pad. `used(id)`: something of it is pressed or held. `pressed()`: a button of it has just gone down.
export function createGamepad(getPads, { used = () => {}, pressed = () => {} } = {}) {
  let mine = null, before = new Map(), pausePending = false; // `before`: which buttons were down, of each of them by its place in the list
  // Slots in getGamepads, not model names: two identical pads are two players. One snapshot per tick.
  let seats = null, inputs = [], joining = [];
  return {
    pair(on) { seats = on ? [null, null] : null; inputs = []; pausePending = false; },
    get missing() { return seats ? seats.indexOf(null) : -1; },
    get picks() { return seats?.map((index) => inputs[index] ?? null); },
    join() {
      for (const index of joining) {
        const seat = this.missing;
        if (seat >= 0 && !seats.includes(index)) seats[seat] = index;
      }
    },
    player(i) { return { poll: () => inputs[seats[i]] ?? { held: 0, pulses: 0 } }; },
    // With what has just gone down for the pages: `any` button that is no direction, also one that has nothing to do in a fight, and the one for `back`.
    poll({ pairing = false, owner } = {}) {
      const now = new Map(), list = getPads() || [];
      let r = null, id = '', fresh = [];
      const previous = inputs;
      if (seats) { inputs = []; joining = []; }
      for (let i = 0; i < list.length; i++) {
        const pad = list[i]; if (!pad || pad.connected === false) continue;
        const was = before.get(i) ?? [], seen = padToInput(pad, was), rising = seen.pressed.flatMap((d, b) => (d && !was[b] ? [b] : []));
        now.set(i, seen.pressed);
        if (seats) {
          inputs[i] = { ...seen, id: pad.id ?? '', fresh: rising, dirs: seen.held & ~(previous[i]?.held ?? 0) };
          if (seats.includes(i)) {
            // Either player can press Start, but only the one who paused drives the menu.
            if (seen.pause) pausePending = true;
            if (owner !== undefined && seats[owner] !== i) continue;
          } else {
            if (rising.includes(0) || seen.pause) joining.push(i);
            // Only on the first pairing screen may an unassigned pad navigate (e.g. back).
            if (!pairing) continue;
          }
        }
        if (rising.length || owner !== undefined) mine = i;
        if (mine === i) { r = seen; id = pad.id ?? ''; fresh = rising; }
      }
      before = now;
      if (seats) seats = seats.map((index) => now.has(index) ? index : null);
      if (!r) { mine = null; return { held: 0, pulses: 0, any: false, back: false }; }
      if (r.pause) pausePending = true;
      if (r.held || r.pulses || r.pause) used(id);
      if (fresh.length) pressed();
      return { held: r.held, pulses: r.pulses, any: fresh.some((b) => !DPAD.includes(b)), back: fresh.includes(BACK) };
    },
    // Whether the pad that plays is still there: one that falls asleep leaves the list.
    get here() { return mine !== null; },
    takePause() { const p = pausePending; pausePending = false; return p; },
    releaseAll() { pausePending = false; }, // a button still down is not a new press
  };
}
