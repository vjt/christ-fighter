import { RULES } from '../sim/constants.js';
import { findFatality } from '../sim/finish.js';

// The finishers that are a scene: a box that comes down, a road sign, a table. Each is a file of its own (finishers/<name>.js) with its sheet of pictures,
// asked for at the first tick of a match, for the two who are in it: nobody pays for the scenes he cannot see, and a match that only stands behind a menu
// asks for nothing. If one is not here when its finisher begins, that finisher is what the game alone makes of it, to its end: the loser on his feet, the
// words of the beats. One that did not come is asked for again at the next match.
// A scene keeps nothing: what it shows is told by the state and by the ticks of the taps that were good, which are kept here. So who skips the last picture
// finds the same end.
//   cast(state, actors, play)                  the two as it wants them drawn: its own copies. `hidden`: not drawn; a `y` under zero: cut at the floor (figures/cast.js)
//   behind(ctx, view, state, play)             under the bodies, `view`: of the stage
//   over(ctx, view, state, cast, play, screen) before the bodies; `cast`: as figures/cast.js made them, `screen`: the view of the screen
//   tap(state, beat, effects)                  if it has one: at a good tap, for what effects.js makes (blood, a glint)
// `play`, the clock of a finisher, in ticks: `t[i]` since the good tap of each beat, less than zero if it has not come; `last`: of the last picture, or -1;
// `missed`: since a beat was missed, or -1. They go on when the match is over: a scene goes on to its end, and stays there.
const SCENES = { pacco_regalo: 'pacco-regalo', fuga_egitto: 'fuga-egitto' };
const ACTS = new Set(['finish', 'fatality', 'finishFail', 'matchEnd']);

const fileOf = (name) => import(`./finishers/${name}.js`);
// What the scenes share comes first: a file that fails because another did not come is not asked for again by WebKit (see LOOK in renderer.js).
export const sceneFile = (name) => fileOf('kit').then(() => fileOf(name));

// `load(name)`: the file of a scene, when it is here.
export function createFinishers({ calm = () => false, load = sceneFile } = {}) {
  const scenes = {}, taps = [Infinity, Infinity, Infinity]; // a scene by the id of its finisher: null while it is on its way
  let match = null, of = null, scene = null; // the match the scenes were asked for; the finisher these taps are of, and its scene if it was here when it began
  const play = { t: [-1, -1, -1], last: -1, missed: -1 };
  function ask(a, b) {
    const id = findFatality(a.charId, b.charId)?.id;
    if (SCENES[id] && scenes[id] === undefined) { scenes[id] = null; load(SCENES[id]).then((file) => { scenes[id] = file.createScene({ calm }); }).catch(() => { scenes[id] = undefined; }); }
  }
  function sceneOf(state) {
    if (match !== state && state.tick > 0) { match = state; ask(state.fighters[0], state.fighters[1]); ask(state.fighters[1], state.fighters[0]); }
    const fin = state.finish;
    if (!fin || !ACTS.has(state.phase)) return null;
    if (of !== fin) { of = fin; taps.fill(Infinity); scene = (fin.beat === 0 && scenes[fin.fatality]) || null; } // no beat of it has passed
    if (!scene) return null;
    const end = state.phase === 'matchEnd', done = end && !!state.result.fatality;
    for (let i = 0; i < taps.length; i++) play.t[i] = state.tick - taps[i];
    play.last = state.phase === 'fatality' ? state.phaseTicks : done ? RULES.FATALITY_TICKS + state.phaseTicks : -1;
    play.missed = state.phase === 'finishFail' ? state.phaseTicks : end && !done ? RULES.FINISH_FAIL_TICKS + state.phaseTicks : -1;
    return scene;
  }
  return {
    note(e, state, effects) {
      if (e.type !== 'finishBeat' || !e.ok || !sceneOf(state)) return;
      taps[e.beat] = state.tick; if (scene.tap) scene.tap(state, e.beat, effects);
    },
    cast(state, actors) { return sceneOf(state) ? scene.cast(state, actors, play) : actors; },
    behind(ctx, view, state) { if (sceneOf(state)) scene.behind(ctx, view, state, play); },
    over(ctx, view, state, cast, screen) { if (sceneOf(state)) scene.over(ctx, view, state, cast, play, screen); },
  };
}
