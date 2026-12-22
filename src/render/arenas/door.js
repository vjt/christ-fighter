import { createStage } from './stage.js';

// The door of the places, for the game. It is not in the first page and neither is what it needs: it comes with what comes late (../late.js), holds no match, and the
// renderer has it in the stead of its stage from then on: it is asked what the stage was asked, and `go`, `front`, `count` besides.
//
// `stable` is the stage of the first page, where the title is, and (...screen) what it was last resized to. A match is fought there when it is the home of who is
// fought, and when his place is not here as it begins: no match waits for a place. Then that place is asked for again with the next match.
// `ask(name)`: a promise of a file that comes late. The place of a match is asked for when the match is made: its file, then its pictures.

// Whose home each place is: one goes there to fight him. Who is not here lives in the stable.
export const HOME = { asinello: 'stable', bue: 'stable', babbo: 'pole', gesu: 'golgotha', giuseppe: 'workshop', madonna: 'grotto' };

export function createPlaces(stable, ask, calm, camera, ...screen) {
  const stage = createStage({ calm, camera }); stage.resize(...screen);
  let trip = 0, busy = false, next = null, known = 0; // the last match that was asked for; whether its place is still on its way; the place, once all of it is here; and of how many matches it is known where they are fought
  let match = null, chosen = false, fixed = false, here = stable; // the match that is drawn; whether where it is fought was chosen, and whether that can still change; who draws it
  // The match is fought in `place`, or in the stable (null). Only one of the two holds what it has painted: the stable is painted meanwhile for a screen of no size,
  // with next to no pixel to a point, and that is next to nothing (it has no other way to let go).
  function move(place) {
    if (place && stage.place !== place) { if (here === stable) stable.resize(0, 0, 0.01, screen[3]); stage.enter(place); }
    if (!place && here !== stable) { stage.enter(null); stable.resize(...screen); }
    here = place ? stage : stable;
    const id = place?.id ?? 'stable', page = document.documentElement.dataset;
    if (page.place !== id) page.place = id; // for who looks at the page from outside: the tests
  }
  return {
    // The next match is between these two: it is fought at the home of the second, which is asked for.
    async go(ids) {
      const mine = ++trip, id = HOME[ids[1]] ?? 'stable'; busy = true; next = null;
      const place = id === 'stable' ? null : await ask(`arenas/${id}`).then((file) => file.default, () => null);
      if (mine !== trip) return;
      let came = !!place;
      if (place && stage.place !== place) came = await stage.ask(place); else stage.ask(null); // what was asked for before is given up
      if (mine !== trip) return;
      next = came ? place : null; busy = false; known += 1;
    },
    // Whether the place of the next match is still on its way. `count` changes when it is known where that match is fought: the game draws a scene that stands
    // still again only when something has come.
    waits: () => busy, count: () => known,
    resize(...size) { screen = size; stage.resize(...size); if (here === stable) stable.resize(...size); },
    // Where a match is fought is chosen before its first tick, as soon as it is known; one that begins before that goes on in the stable, to its end.
    draw(ctx, scene, state) {
      if (state !== match) { match = state; chosen = fixed = false; }
      if (!fixed) {
        if (!busy) { move(next); chosen = true; } else if (state.tick && !chosen) move(null);
        fixed = state.tick > 0;
      }
      here.draw(ctx, scene, state);
    },
    front(ctx, scene) { if (here !== stable) stage.front(ctx, scene); },
    // Where the lamps are; `of`: the place they are of, for who lights the bodies with its colours (figures/solid.js).
    lamps() { const lamps = here.lamps(); lamps.of = here === stable ? null : stage.place; return lamps; },
  };
}
