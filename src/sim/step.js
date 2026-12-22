import { IN, IN_DIRS, RULES } from './constants.js';
import { updateBreakers, updateFighter, updateHold, physics, places } from './fighter.js';
import { resolveCombat } from './combat.js';
import { updateProjectiles } from './projectiles.js';
import { updateHazards } from './hazards.js';
import { tickStatus } from './status.js';
import { specialDir } from './moves.js';
import { callCarisma } from './carismi/index.js';
import { updateRoundFlow, checkRoundEnd } from './round.js';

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
    if (bits & IN.LIGHT) { f.buf.light = RULES.BUFFER_TICKS; f.buf.lightAt = state.tick; }
    if (bits & IN.HEAVY) f.buf.heavy = RULES.BUFFER_TICKS;
    if (bits & IN.LOW_LIGHT) { f.buf.lowLight = RULES.BUFFER_TICKS; f.buf.lowLightAt = state.tick; }
    if (bits & IN.LOW_HEAVY) f.buf.lowHeavy = RULES.BUFFER_TICKS;
    if (bits & IN.SPECIAL) { f.buf.special = RULES.BUFFER_TICKS; f.buf.sdir = specialDir(bits); }
    if (bits & IN.SUPER) f.buf.super = RULES.BUFFER_TICKS;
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
  updateFighter(state, state.fighters[0]);
  updateFighter(state, state.fighters[1]);
  physics(state, from);
  updateProjectiles(state);
  updateHazards(state);
  resolveCombat(state);
  tickStatus(state);
  for (const f of state.fighters) callCarisma(state, f, 'onTick');
  checkRoundEnd(state);
  return state;
}
