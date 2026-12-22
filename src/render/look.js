import { createComic } from './comic.js';
import { createDirector } from './director.js';
import { createImpact } from './impact.js';
import { createLoaves } from './loaves.js';
import { createSupers } from './supers.js';

// How a fight looks and feels, beyond the bodies and the stage: the stop and the shake of a blow, the moment of a super and what it is made of, what a double goes away in, the K.O., the words.
// All of it is behind this one door, and none of it is in the first page: renderer.js asks for it when the title stands, and draws a fight without it
// until it is here. What is given here is what PLAIN has in renderer.js, which does nothing: a thing added here is added there.
export function createLook({ calm }) {
  const impact = createImpact({ calm }), director = createDirector({ calm }), supers = createSupers(), loaves = createLoaves({ calm }), comic = createComic({ calm });
  return {
    note(ev, state) { impact.note(ev, state); director.note(ev, state); supers.note(ev, state); loaves.note(ev, state); comic.note(ev, state); }, // every event of the fight, in the frame it comes with
    shake: impact.shake, struck: impact.struck, flash: impact.flash,     // impact.js
    shot: director.shot, behind: director.behind,                        // director.js
    front(ctx, view, state) { director.front(ctx, view, state); comic.front(ctx, view, state); }, // the name of a super, and the counter of a combo
    // what a super is made of, the loaves of a double, and the words of the blows. `view`: that of the screen
    over(ctx, scene, state, cast, view) { supers.draw(ctx, scene, state, cast); loaves.draw(ctx, scene, state.tick); comic.over(ctx, scene, state, view); },
    slam: comic.slam,                                                    // comic.js
  };
}
