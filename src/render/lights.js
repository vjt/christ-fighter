// How a light of a place answers a blow that shakes the stage: one that hangs swings on its cord, and every flame gutters. The same numbers in, the same out:
// nothing is kept here, and nothing is made.
// A blow (impact.js keeps the last few): `born`, the tick it landed at; `much`, how hard it was, from 0 to 1, the blow that ends a round; `way`, 1 if it went to our
// right and -1 if to our left; `at`, where it landed, in view units.
// What a light does with it is of its place (arenas/stage.js): `sway` [radians it goes out to at the hardest blow, ticks of one swing, ticks until it hangs still],
// `gutter` [how much of its strength the hardest blow takes from its flame, ticks until it burns as before; the stage has a third number of its own there].
const RUNS = 40;   // units a tick: how fast a blow goes through the beams and the ground, so that a light farther from it answers later
const WAVER = 1.9; // radians a tick: how fast a flame that was blown at trembles

// Ticks since `blow` came to a light at `x`. Less than 0: it is on its way.
export const sinceOf = (now, blow, x) => now - blow.born - Math.abs(x - blow.at) / RUNS;

// Radians from straight down, to our right if more than 0, `since` ticks after it came. The light goes out the way the blow went and comes back, less each time.
export function swingOf(since, blow, [most, turn, lasts]) {
  if (!(since >= 0 && since < lasts)) return 0;
  const left = 1 - since / lasts;
  return blow.way * blow.much * most * left * left * Math.sin((2 * Math.PI * since) / turn);
}

// What is left of the strength of a flame: 1 when nothing blew at it. It is low at once and comes back trembling, never to more than it was.
export function gustOf(since, blow, [most, lasts]) {
  if (!(since >= 0 && since < lasts)) return 1;
  const left = 1 - since / lasts;
  return 1 - blow.much * most * left * left * (0.75 + 0.25 * Math.cos(WAVER * since));
}
