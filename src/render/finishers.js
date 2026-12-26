import { RULES } from '../sim/constants.js';
import { findFatality } from '../sim/finish.js';
import { createScene as centrifuga } from './centrifuga.js';
import { createScene as conversione } from './conversione.js';
import { createScene as costellazione } from './costellazione.js';
import { createScene as fugaEgitto } from './fuga-egitto.js';
import { createScene as paccoRegalo } from './pacco-regalo.js';
import { createScene as penitenza } from './penitenza.js';
import { createScene as porta } from './porta.js';
import { createScene as regolaArte } from './regola-arte.js';
import { createScene as seminatore } from './seminatore.js';
import { createScene as ultimaCena } from './ultima-cena.js';

// The finishers that are a scene: a box that comes down, a road sign, a table. Each is a file of its own, named as its finisher, with one sheet of
// pictures (assets/finishers/). The files come with the look; the pictures are asked for at the first tick of a match, for the two who are in it: nobody
// pays for the scenes he cannot see, and a match that only stands behind a menu asks for nothing. If the pictures of one are not here when its finisher
// begins, that finisher is what the game alone makes of it, to its end: the loser on his feet, the words of the beats.
// A scene keeps nothing: what it shows is told by the state and by the ticks of the taps that were good, which are kept here. So who skips the last picture
// finds the same end.
//   sheet                                      its pictures
//   wear(state)                                if it has one: in every frame before its finisher, for what is made of its pictures by what they wear
//   cast(state, actors, play)                  the two as it wants them drawn: its own copies. `hidden`: not drawn; a `y` under zero: cut at the floor (figures/cast.js)
//   behind(ctx, view, state, play)             under the bodies, `view`: of the stage
//   over(ctx, view, state, cast, play, screen) before the bodies; `cast`: as figures/cast.js made them, `screen`: the view of the screen
//   tap(state, beat, things, play)             if it has one: at a good tap, for what the things of a fight make (fight.js: a little blood)
// `play`, the clock of a finisher, in ticks: `t[i]` since the good tap of each beat, less than zero if it has not come; `last`: of the last picture, or -1;
// `missed`: since a beat was missed, or -1. They go on when the match is over: a scene goes on to its end, and stays there.
// The words of a scene are in the first page, but those of La Porta, of La Centrifuga, of La Costellazione and of La Penitenza: they are in the file of the scene, which puts them in T.fatalities when it comes. Until then its beats have none.
// `stomp(state, amp, ticks, wait)`: what a scene makes come down pushes the stage (impact.js); not for who asked for less motion.
const SCENES = { pacco_regalo: paccoRegalo, fuga_egitto: fugaEgitto, seminatore, conversione, regola_arte: regolaArte, ultima_cena: ultimaCena, porta, centrifuga, costellazione, penitenza };
// A scene that shows a part of a body has two sheets, alike in all but the skin: as the body is painted, and `-3d`, as its model is. Which one is said when the scene is made, `solid`.
const BODY = new Set(['conversione']);
const ACTS = new Set(['finish', 'fatality', 'finishFail', 'matchEnd']);

// `solid()`: whether the bodies are in 3D now: a match keeps it to its end, but for a phone that takes the graphics chip away.
export function createFinishers({ calm = () => false, solid = () => false, stomp = () => {} } = {}) {
  const scenes = { true: {}, false: {} }, taps = [Infinity, Infinity, Infinity]; // a scene by whether its sheet is that of the model, and by the id of its finisher, made when its pictures are asked for
  let match = null, way = false, of = null, scene = null; // the match the pictures were asked for, and whether it was in 3D; the finisher these taps are of, and its scene if its pictures were here when it began
  const play = { t: [-1, -1, -1], last: -1, missed: -1 };
  const kept = (id) => scenes[way && BODY.has(id)];
  function ask(a, b) { const id = findFatality(a.charId, b.charId)?.id; if (SCENES[id]) kept(id)[id] ??= SCENES[id]({ calm, solid: way, stomp }); }
  function sceneOf(state) {
    if ((match !== state || way !== solid()) && state.tick > 0) { match = state; way = solid(); ask(state.fighters[0], state.fighters[1]); ask(state.fighters[1], state.fighters[0]); }
    const fin = state.finish;
    if (!fin || !ACTS.has(state.phase)) return null;
    if (of !== fin) { of = fin; taps.fill(Infinity); const made = kept(fin.fatality)[fin.fatality]; scene = fin.beat === 0 && made && made.sheet.naturalWidth > 0 ? made : null; } // no beat of it has passed
    if (!scene) return null;
    const end = state.phase === 'matchEnd', done = end && !!state.result.fatality;
    for (let i = 0; i < taps.length; i++) play.t[i] = state.tick - taps[i];
    play.last = state.phase === 'fatality' ? state.phaseTicks : done ? RULES.FATALITY_TICKS + state.phaseTicks : -1;
    play.missed = state.phase === 'finishFail' ? state.phaseTicks : end && !done ? RULES.FINISH_FAIL_TICKS + state.phaseTicks : -1;
    return scene;
  }
  return {
    note(e, state, things) {
      if (e.type !== 'finishBeat' || !e.ok || !sceneOf(state)) return;
      taps[e.beat] = state.tick; if (scene.tap) scene.tap(state, e.beat, things, play);
    },
    cast(state, actors) { return sceneOf(state) ? scene.cast(state, actors, play) : actors; },
    behind(ctx, view, state) { if (sceneOf(state)) scene.behind(ctx, view, state, play); else if (state.tick > 0) for (const made of Object.values(scenes[way])) made.wear?.(state); },
    over(ctx, view, state, cast, screen) { if (sceneOf(state)) scene.over(ctx, view, state, cast, play, screen); },
  };
}
