import { placeOf } from '../late.js';

// The door of the places, for the game. It is not in the first page: it comes with what comes late (../late.js), holds no match, and the renderer has it in the
// stead of its stage from then on: it is asked what the stage was asked, and `go` and `count` besides.
//
// `stage` is the stage of the first page, which draws one place at a time, and `stable` the place it has drawn until now: the title is there. A match is fought
// there when that is its place (late.js says which), and when its place is not here as it begins: no match waits for a place. Then that place is asked for again
// with the next match. `ask(name)`: a promise of a file that comes late. The place of a match is asked for when the match is made: its file, then its pictures.

export function createPlaces(stage, stable, ask) {
  let trip = 0, busy = false, next = stable, turns = 0; // the last match that was asked for; whether its place is still on its way; the place, once all of it is here; and how many times that was another than the one that is drawn
  let match = null, chosen = false, fixed = false; // the match that is drawn; whether where it is fought was chosen, and whether that can still change
  // The match is fought in `place`: the stage lets go of what it had painted of the one before.
  function move(place) {
    if (stage.place !== place) stage.enter(place);
    const page = document.documentElement.dataset;
    if (page.place !== place.id) page.place = place.id; // for who looks at the page from outside: the tests
  }
  return {
    // The next match is between these two, and in the place `wish` if one was chosen for it: its place is asked for.
    async go(ids, wish) {
      const mine = ++trip, id = placeOf(ids, wish); busy = true; next = stable;
      const place = id === stable.id ? stable : await ask(`arenas/${id}`).then((file) => file.default, () => null);
      if (mine !== trip) return;
      let came = !!place;
      if (place && place !== stable && stage.place !== place) came = await stage.ask(place); else stage.ask(null); // what was asked for before is given up
      if (mine !== trip) return;
      next = came ? place : stable; busy = false; if (next !== stage.place) turns += 1;
    },
    // Whether the place of the next match is still on its way. `count` changes when that match is to be fought elsewhere than what is drawn: the game draws a
    // scene that stands still again only when something has come.
    waits: () => busy, count: () => turns,
    resize(...size) { stage.resize(...size); },
    // Where a match is fought is chosen before its first tick, as soon as it is known; one that begins before that goes on in the stable, to its end.
    draw(ctx, scene, state) {
      if (state !== match) { match = state; chosen = fixed = false; }
      if (!fixed) {
        if (!busy) { move(next); chosen = true; } else if (state.tick && !chosen) move(stable);
        fixed = state.tick > 0;
      }
      stage.draw(ctx, scene, state);
    },
    front(ctx, scene) { stage.front(ctx, scene); },
    // Where the lamps are; `of`: the place they are of, if it is not the stable, for who lights the bodies with its colours (figures/solid.js).
    lamps() { const lamps = stage.lamps(); lamps.of = stage.place === stable ? null : stage.place; return lamps; },
  };
}
