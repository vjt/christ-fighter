import { createArts } from './arts.js';
import { createComic } from './comic.js';
import { createDirector } from './director.js';
import { createFinishers } from './finishers.js';
import { createImpact } from './impact.js';
import { createLoaves } from './loaves.js';
import { createSupers } from './supers.js';
import { createWares } from './wares.js';

// How a fight looks and feels, beyond the bodies and the stage: the stop and the shake of a blow, the moment of a super and what it is made of, what a double goes away in, the K.O., the words.
// All of it is behind this one door, and none of it is in the first page: renderer.js asks for it when the title stands, and draws a fight without it
// until it is here. What is given here is what PLAIN has in renderer.js, which does nothing: a thing added here is added there.
// `solid()`: whether the bodies are in 3D now, for what is made of the skin of one of them.
export function createLook({ calm, solid = () => false }) {
  const impact = createImpact({ calm }), director = createDirector({ calm }), supers = createSupers({ solid }), loaves = createLoaves({ calm }), arts = createArts({ calm }), wares = createWares({ calm }), comic = createComic({ calm }), finishers = createFinishers({ calm, solid, stomp: impact.stomp });
  return {
    // every event of the fight, in the frame it comes with. `things`: those of the fight (fight.js), for the blood a scene asks for
    note(ev, state, things) { impact.note(ev, state); director.note(ev, state); supers.note(ev, state); loaves.note(ev, state); arts.note(ev, state); wares.note(ev, state); comic.note(ev, state); finishers.note(ev, state, things); },
    shake: impact.shake, flash: impact.flash, blows: impact.blows,       // impact.js; `blows`: what the lights of the place answer (arenas/stage.js)
    struck: (state, actors) => finishers.cast(state, impact.struck(state, actors)), // who is drawn: one who trembles under a blow, the two of a finisher where its scene wants them
    shot: director.shot,                                                 // director.js
    behind(ctx, scene, state) { director.behind(ctx, scene, state); finishers.behind(ctx, scene, state); },
    front(ctx, view, state) { director.front(ctx, view, state); comic.front(ctx, view, state); }, // the name of a super, and the counter of a combo
    // what a super is made of, the loaves of a double, what a strong blow leaves, and the words of the blows. `view`: that of the screen
    over(ctx, scene, state, cast, view) { supers.draw(ctx, scene, state, cast); loaves.draw(ctx, scene, state.tick); arts.draw(ctx, scene, state, cast); wares.draw(ctx, scene, state, cast); finishers.over(ctx, scene, state, cast, view); comic.over(ctx, scene, state, view); },
    slam: comic.slam,                                                    // comic.js
    tells: comic.tells,                                                  // comic.js
  };
}
