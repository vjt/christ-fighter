import { createImpact } from './impact.js';
import { createLoaves } from './loaves.js';

// How a fight looks and feels, beyond the bodies and the stage: the stop and the shake of a blow, and what a double goes away in.
// All of it is behind this one door, and none of it is in the first page: renderer.js asks for it when the title stands, and draws a fight without it
// until it is here. What is given here is what PLAIN has in renderer.js, which does nothing: a thing added here is added there.
export function createLook({ calm }) {
  const impact = createImpact({ calm }), loaves = createLoaves({ calm });
  return {
    note(ev, state) { impact.note(ev, state); loaves.note(ev, state); }, // every event of the fight, in the frame it comes with
    shake: impact.shake, struck: impact.struck, flash: impact.flash,     // impact.js
    over(ctx, view, state) { loaves.draw(ctx, view, state.tick); },      // loaves.js
  };
}
