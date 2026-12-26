import { RULES } from './constants.js';
import { createFighter, freshRound } from './state.js';
import { callCarisma, initCarisma } from './carismi/index.js';

export function createMatch({ chars = ['babbo', 'gesu'], cpu = [null, null], seed = 1 } = {}) {
  const state = {
    tick: 0,
    rng: seed | 0,
    phase: 'intro',
    phaseTicks: 0,
    round: 1, timer: RULES.ROUND_TICKS, wins: [0, 0],
    roundWinner: null,
    hitstop: 0, freeze: 0,
    left: 0, // who was on the left the last time that they were not on the same spot
    fighters: [createFighter(0, chars[0]), createFighter(1, chars[1])],
    projectiles: [], hazards: [], doubles: [], bodies: [],
    events: [],
    finish: null, roundHow: null,
    result: null,
    config: { chars: [chars[0], chars[1]], cpu: [cpu[0], cpu[1]], seed },
  };
  for (const f of state.fighters) initCarisma(f);
  return state;
}

// Everything begins again but for what a fighter carries over (freshRound): of his Carisma, what its own `onRoundStart` does not end.
export function startRound(state) {
  for (const f of state.fighters) {
    Object.assign(f, freshRound(f));
    callCarisma(state, f, 'onRoundStart');
  }
  state.projectiles = []; state.hazards = []; state.doubles = []; state.bodies = [];
  state.timer = RULES.ROUND_TICKS;
  state.hitstop = 0; state.freeze = 0; state.left = 0;
  state.roundWinner = null;
  state.phase = 'intro';
  state.phaseTicks = 0;
}
