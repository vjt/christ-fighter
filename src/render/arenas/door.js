// The door of the places, for the game. It is not in the first page, and neither is anything it brings: the first page has no room, so what the renderer says of it
// is as short as it can be, and the rest is said here. The renderer asks for this file when a match is made between two (load), and again with the next match if it
// did not come; then it has this in the stead of its stage, and asks it what it asked the stage, and `go`, `front`, `count` besides.
//
// `stable` is the stage of the first page, where the title is, and (...screen) what it was last resized to. A match is fought there when it is the home of who is
// fought, and when his place is not here as it begins: no match waits for a place. Then that place is asked for again with the next match.
//
// It imports nothing by itself. What it brings comes in three journeys, each file when those it needs are here, so that one which does not come is the only one that
// fails and is asked for again (see LOOK in renderer.js): the homes and the brushes, then the stage of the places, then the place.
export function createPlaces(stable, calm, camera, ...screen) {
  let kit = null, stage = null; // `kit`: a promise of what all places need; `stage`: theirs, once it is here
  let trip = 0, busy = false, next = null, known = 0; // the last match that was asked for; whether its place is still on its way; the place, once all of it is here; and of how many matches it is known where they are fought
  let match = null, chosen = false, fixed = false, here = stable; // the match that is drawn; whether where it is fought was chosen, and whether that can still change; who draws it
  const bring = () => (kit ??= Promise.all([import('../../data/arenas.js'), import('./brushes.js')])
    .then(([data]) => import('./stage.js').then(({ createStage }) => { stage = createStage({ calm, camera }); stage.resize(...screen); return data; }))
    .catch(() => { kit = null; return null; }));
  // The match is fought in `place`, or in the stable (null). Only one of the two holds what it has painted: the stable is painted meanwhile for a screen of no size,
  // with next to no pixel to a point, and that is next to nothing (it has no other way to let go, and the first page no room for one).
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
      const mine = ++trip; busy = true; next = null;
      const data = await bring(), id = data?.HOME[ids[1]];
      let place = null, came = false;
      if (id && id !== 'stable') place = await data.ARENAS[id]().then((m) => m.default, () => null);
      if (mine !== trip) return;
      if (place && stage.place !== place) came = await stage.ask(place); else { stage?.ask(null); came = !!place; } // what was asked for before is given up
      if (mine !== trip) return;
      next = came ? place : null; busy = false; known += 1;
    },
    // Whether the place of the next match is still on its way. `count` changes when it is known where that match is fought: the game draws a scene that stands
    // still again only when something has come.
    waits: () => busy, count: () => known,
    resize(...size) { screen = size; stage?.resize(...size); if (here === stable) stable.resize(...size); },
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
