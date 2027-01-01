import { IN, IN_DIRS } from '../sim/constants.js';

// The specials with the directions, for keyboard and gamepad: a second way in, beside the special button. A motion ends in a punch or a
// kick, and with it goes out the word that the special button or a swipe would send: the match never knows how it was asked for.
// By special, for who tells the player of them: the words are in strings.js.
export const MOTIONS = { n: ['down', 'forward', 'punch'], f: ['back', 'forward', 'punch'], u: ['down', 'forward', 'kick'], b: ['down', 'back', 'either'] };
// The tap back of `f` has to be a short one.
const STEP = 8; // ticks: the longest a direction in between may last, a tap back too, and from the last direction to the button
const PUNCHES = IN.LIGHT | IN.HEAVY, KICKS = IN.LOW_LIGHT | IN.LOW_HEAVY, BUTTONS = PUNCHES | KICKS;
const both = (dirs, a) => (dirs & a) === a;

// The side the other one is on, for the motions of who plays; 0 when none is to be read: out of the fight, in the air, and while he is held or reels from a blow. There
// a button is his way out, and with the directions that he had just made in his guard it would go out as a special.
const HELPLESS = new Set(['held', 'hitstun']);
export function toward({ phase, fighters }, player = 0) {
  const f = fighters[player], o = fighters[1 - player];
  return phase === 'fight' && f.y === 0 && !HELPLESS.has(f.action) ? Math.sign(o.x - f.x) || f.facing : 0;
}

// `source`: a keyboard or a pad. `sees()`: 1 or -1, the side the other fighter is on; 0 when no motion is to be read (`toward`).
// `wanted()`: whether the player has them on.
export function withMotions(source, { sees, wanted = () => true }) {
  let now = 0, held = []; // what was held, one after the other: { dirs, from }, the last one now

  function follow(dirs) {
    if (both(dirs, IN.LEFT | IN.RIGHT)) dirs &= ~(IN.LEFT | IN.RIGHT);
    if (both(dirs, IN.UP | IN.DOWN)) dirs &= ~(IN.UP | IN.DOWN);
    if (dirs & IN.UP) held = []; // who jumps is not doing one
    if (held.length === 0 || held.at(-1).dirs !== dirs) held = [...held.slice(-7), { dirs, from: now }];
  }
  const lasted = (i) => (i + 1 < held.length ? held[i + 1].from : now) - held[i].from;

  // Whether what was held ends toward `side`, begun just now, and comes from `first`, with nothing in between but nothing at all or `between`.
  function ends(side, first, between) {
    let i = held.length - 1;
    if (held[i]?.dirs === 0) i -= 1; // let go already
    if (i < 1 || held[i].dirs !== side || now - held[i].from > STEP) return -1;
    for (i -= 1; i >= 0 && held[i].dirs !== first; i -= 1) if ((held[i].dirs !== 0 && held[i].dirs !== between) || lasted(i) > STEP) return -1;
    return i;
  }
  const quarter = (side) => ends(side, IN.DOWN, IN.DOWN | side) >= 0;
  // Back must be a tap, whatever it was held with: who guards and then walks in with a punch gets his punch.
  function flick(back, forward) {
    let i = ends(forward, back, 0);
    if (i < 0) return false;
    const end = held[i + 1].from;
    while (i > 0 && held[i - 1].dirs & back) i -= 1;
    return end - held[i].from <= STEP;
  }
  // The word in place of the button: its bits, and whether the directions go with it.
  function read(button, toward) {
    const forward = toward > 0 ? IN.RIGHT : IN.LEFT, back = toward > 0 ? IN.LEFT : IN.RIGHT;
    const swipe = (side) => IN.SPECIAL | (side === IN.RIGHT ? IN.SW_RIGHT : IN.SW_LEFT);
    if (quarter(forward)) return button & PUNCHES ? { pulses: IN.SPECIAL, still: true } : { pulses: IN.SPECIAL | IN.SW_UP };
    if (quarter(back)) return { pulses: swipe(back) };
    return button & PUNCHES && flick(back, forward) ? { pulses: swipe(forward) } : null;
  }

  return {
    poll(t) {
      const r = source.poll(t);
      now += 1; follow(r.held & IN_DIRS);
      const button = r.pulses & BUTTONS, toward = sees();
      // one button, and nothing else with it: two at once are something of their own
      if (!button || button & (button - 1) || r.pulses !== button || !toward || !wanted()) return r;
      const word = read(button, toward);
      if (!word) return r;
      held = []; // a motion is good for one blow
      // the button goes with it: if the special cannot start, because what he has thrown is still flying, the blow does
      return { held: word.still ? 0 : r.held, pulses: word.pulses | button }; // with a direction held the neutral one would come out as another
    },
    releaseAll() { held = []; source.releaseAll?.(); },
  };
}
