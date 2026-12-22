import { T } from '../data/strings.js';
import { IN } from '../sim/constants.js';
import { PAUSE_BUTTON, PULSES } from './gamepad.js';
import { KEYMAP } from './keyboard.js';
import { MOTIONS } from './motions.js';

// How a thing is done with what the player has in his hands: 'keys', 'pad' or 'touch'. Everything comes from the tables of the inputs: this only gives them their names.
// The answer is a list of words and of `{ cap }`: a key or a button, by the name that is written on it.

// The buttons of a pad, by their place in the standard mapping. Each maker has names of his own; who is not known has those of the first.
const FACES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU'],
  sony: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'SHARE', 'OPTIONS'],
  nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+'],
};
const makerOf = (id) => (/054c|sony|dualshock|dualsense|playstation/i.test(id) ? 'sony' : /057e|nintendo|joy-con|pro controller/i.test(id) ? 'nintendo' : 'xbox');

const BITS = { L: IN.LIGHT, H: IN.HEAVY, K: IN.LOW_LIGHT, KH: IN.LOW_HEAVY, special: IN.SPECIAL, super: IN.SUPER, throw: IN.LIGHT | IN.LOW_LIGHT, glory: IN.HEAVY | IN.LOW_HEAVY, left: IN.LEFT, right: IN.RIGHT, up: IN.UP, down: IN.DOWN };
const TOUCH = { L: [T.btnPunch, T.btnFast], H: [T.btnPunch, T.btnStrong], K: [T.btnKick, T.btnFast], KH: [T.btnKick, T.btnStrong], super: [T.btnSuper] };
const PAIRS = { throw: { spot: T.spot, of: ['L', 'K'] }, glory: { spot: T.strongSpot, of: ['H', 'KH'] } }; // two at once: where to touch, and which they are
const DIRS = { n: null, f: 'forward', u: 'up', b: 'back' }; // of a special; a swipe always has a direction, and the neutral one is the one down

// `way`: what he plays with; `id`: that of his pad, as the browser says it.
export function createHands(way, id = '') {
  // Every key or button that sends `what`; none if it takes two of them, or none has it.
  const all = (what) => (way === 'keys' ? Object.keys(KEYMAP).filter((c) => KEYMAP[c] === BITS[what]).map((c) => T.caps[c] ?? c.replace('Key', ''))
    : way === 'pad' ? PULSES.filter(([, bit]) => bit === BITS[what]).map(([i]) => FACES[makerOf(id)][i]) : TOUCH[what] ? [TOUCH[what].join(' ')] : []);
  const cap = (what) => ({ cap: all(what)[0] });
  return {
    way, id, all,
    pause: way === 'pad' ? FACES[makerOf(id)][PAUSE_BUTTON] : way === 'keys' ? T.caps.Escape : null,
    // `what`: L, H, K, KH, super; n, f, u, b: the four specials; throw, glory. As the tokens of the computer player (ai/cpu.js).
    how(what) {
      if (what in PAIRS) { const { spot, of: [a, b] } = PAIRS[what]; return way === 'touch' ? [spot] : all(what).length ? [cap(what)] : [cap(a), '+', cap(b)]; }
      if (!(what in DIRS)) return [cap(what)];
      if (way === 'touch') return [`${T.swipe} ${T.dirs[DIRS[what] ?? 'down']}`];
      return DIRS[what] ? [cap('special'), T.holding, T.dirs[DIRS[what]]] : [cap('special')];
    },
    // The same special with the directions (motions.js); null where there is no such way.
    motion: (what) => (way === 'touch' ? null : [MOTIONS[what].map((w) => T.dirs[w]).join(', ')]),
  };
}
