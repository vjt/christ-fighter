import { createComic } from './comic.js';
import { createDirector } from './director.js';
import { createImpact } from './impact.js';
import { createSupers } from './supers.js';

// How a fight looks and feels, beyond the bodies and the stage: the stop and the shake of a blow, the moment of a super and what it is made of, the K.O., the words.
// All of it is behind this one door, and none of it is in the first page: renderer.js asks for it when the title stands, and draws a fight without it
// until it is here. What is given here is what PLAIN has in renderer.js, which does nothing: a thing added here is added there.
export function createLook({ calm }) {
  const impact = createImpact({ calm }), director = createDirector({ calm }), supers = createSupers(), comic = createComic({ calm });
  return {
    note(ev, state) { impact.note(ev, state); director.note(ev, state); supers.note(ev, state); comic.note(ev, state); }, // every event of the fight, in the frame it comes with
    shake: impact.shake, struck: impact.struck, flash: impact.flash,     // impact.js
    shot: director.shot, behind: director.behind, front: director.front, // director.js
    over(ctx, scene, state, cast) { supers.draw(ctx, scene, state, cast); director.over(ctx, scene, state); }, // supers.js, and the rays of a K.O.
    slam: comic.slam,                                                    // comic.js
  };
}
