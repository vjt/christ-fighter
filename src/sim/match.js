import { RULES, STAGE } from './constants.js';
import { createFighter } from './fighter.js';
import { callCarisma, initCarisma } from './carismi/index.js';
import { getChar } from '../data/roster.js';

export function createMatch({ chars = ['babbo', 'gesu'], cpu = [null, null], seed = 1 } = {}) {
  const state = {
    tick: 0,
    rng: seed | 0,
    phase: 'intro',
    phaseTicks: 0,
    round: 1, timer: RULES.ROUND_TICKS, wins: [0, 0],
    roundWinner: null,
    hitstop: 0, freeze: 0,
    fighters: [createFighter(0, chars[0]), createFighter(1, chars[1])],
    projectiles: [], hazards: [],
    events: [],
    finish: null, roundHow: null,
    result: null,
    config: { chars: [chars[0], chars[1]], cpu: [cpu[0], cpu[1]], seed },
  };
  for (const f of state.fighters) initCarisma(f);
  return state;
}

// Resets positions, health, timer and projectiles. FEDE (meter) carries over; so does the Carisma
// state, except what its own `onRoundStart` ends.
export function startRound(state) {
  for (const f of state.fighters) {
    f.x = STAGE.START_X[f.idx]; f.y = 0; f.vx = 0; f.vy = 0;
    f.facing = f.idx === 0 ? 1 : -1;
    f.hp = getChar(f.charId).stats.hp;
    f.action = 'idle'; f.actionTick = 0;
    f.moveId = null; f.moveConnect = null;
    f.stun = 0; f.invuln = 0; f.crouching = false;
    f.jumpDir = 0; f.airAttackUsed = false; f.held = 0;
    f.buf = { light: 0, heavy: 0, lowLight: 0, lowHeavy: 0, special: 0, super: 0, sdir: 'n', lightAt: 0, lowLightAt: 0 };
    f.comboHits = 0; f.comboMoves = []; f.struck = false;
    f.armorUsed = 0; f.status = { poison: 0 };
    callCarisma(state, f, 'onRoundStart');
  }
  state.projectiles = []; state.hazards = [];
  state.timer = RULES.ROUND_TICKS;
  state.hitstop = 0; state.freeze = 0;
  state.roundWinner = null;
  state.phase = 'intro';
  state.phaseTicks = 0;
}
