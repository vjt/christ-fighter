import { IN, IN_ACTIONS, IN_DIRS, RULES } from './constants.js';
import { updateBreakers, updateFighters, updateHold, physics, places } from './fighter.js';
import { resolveCombat } from './combat.js';
import { updateProjectiles } from './projectiles.js';
import { pull, updateHazards } from './hazards.js';
import { updateDoubles } from './doubles.js';
import { updateBodies } from './bodies.js';
import { tickStatus } from './status.js';
import { specialDir } from './moves.js';
import { callCarisma } from './carismi/index.js';
import { updateRoundFlow, checkRoundEnd } from './round.js';

const BUTTONS = Object.entries({ light: IN.LIGHT, heavy: IN.HEAVY, lowLight: IN.LOW_LIGHT, lowHeavy: IN.LOW_HEAVY, special: IN.SPECIAL, super: IN.SUPER }); // as `buf` calls them

function cleanInput(bits) {
  if ((bits & (IN.LEFT | IN.RIGHT)) === (IN.LEFT | IN.RIGHT)) bits &= ~(IN.LEFT | IN.RIGHT);
  if ((bits & (IN.UP | IN.DOWN)) === (IN.UP | IN.DOWN)) bits &= ~(IN.UP | IN.DOWN);
  return bits;
}

// The only function that advances the state.
export function step(state, inputs) {
  state.events = [];
  for (let i = 0; i < 2; i++) {
    const bits = cleanInput(inputs[i] | 0);
    const f = state.fighters[i];
    f.held = bits & IN_DIRS;
    for (const [name, bit] of BUTTONS) if (bits & bit) {
      f.buf[name] = RULES.BUFFER_TICKS; if (`${name}At` in f.buf) f.buf[`${name}At`] = state.tick;
    }
    if (bits & IN_ACTIONS && f.action === 'dizzy' && state.phase === 'fight') f.stun -= RULES.DIZZY_PRESS; // here, so that it counts also while everything stands still, once for all the buttons
    if (bits & IN.SPECIAL) f.buf.sdir = specialDir(bits);
  }
  state.tick += 1;
  state.phaseTicks += 1;
  if (state.phase !== 'fight') { updateRoundFlow(state, inputs); return state; }
  if (state.freeze > 0) { state.freeze -= 1; return state; }
  if (state.hitstop > 0) { state.hitstop -= 1; return state; }
  if (!state.fighters.some((f) => callCarisma(state, f, 'timerStopped'))) state.timer -= 1;
  const from = places(state);
  updateBreakers(state);
  updateHold(state);
  updateFighters(state);
  pull(state);
  physics(state, from);
  updateProjectiles(state);
  updateHazards(state);
  updateDoubles(state);
  updateBodies(state);
  resolveCombat(state);
  tickStatus(state);
  for (const f of state.fighters) callCarisma(state, f, 'onTick');
  checkRoundEnd(state);
  return state;
}
