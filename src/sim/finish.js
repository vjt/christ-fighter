import { getChar } from '../data/roster.js';
import { FATALITIES } from '../data/fatalities.js';
import { IN, RULES } from './constants.js';

const PRESS = IN.LIGHT | IN.HEAVY | IN.LOW_LIGHT | IN.LOW_HEAVY | IN.SPECIAL | IN.SUPER;

// The most specific row wins: an exact pair, then a row naming the victim, then one naming the
// performer. A performer who cannot finish has none.
export function findFatality(performerId, victimId, table = FATALITIES) {
  if (!getChar(performerId).canFinish) return null;
  let best = null, bestScore = 0;
  for (const row of table) {
    if (row.performer !== '*' && row.performer !== performerId) continue;
    if (row.victim !== '*' && row.victim !== victimId) continue;
    const score = (row.performer !== '*' ? 1 : 0) + (row.victim !== '*' ? 2 : 0);
    if (best === null || score > bestScore) { best = row; bestScore = score; }
  }
  return best;
}

export function startFinish(state, winnerIdx, row) {
  state.phase = 'finish';
  state.phaseTicks = 0;
  state.finish = { fatality: row.id, winner: winnerIdx, beat: 0, results: [] };
  const loser = state.fighters[1 - winnerIdx];
  loser.action = 'dizzy'; loser.actionTick = 0; loser.vx = 0; loser.vy = 0; loser.y = 0;
  const w = state.fighters[winnerIdx];
  w.action = 'idle'; w.actionTick = 0; w.vx = 0;
}

function fail(state) {
  state.phase = 'finishFail';
  state.phaseTicks = 0;
  const loser = state.fighters[1 - state.finish.winner];
  loser.action = 'ko'; loser.actionTick = 0;
}

function toMatchEnd(state, fatality) {
  const w = state.finish.winner;
  state.phase = 'matchEnd';
  state.phaseTicks = 0;
  state.result = { winner: w, fatality, forgiven: false };
  state.events.push({ type: 'matchEnd' });
}

// One tick of the 'finish' phase (phaseTicks already incremented).
export function updateFinish(state, inputs) {
  const fin = state.finish;
  const late = state.phaseTicks - RULES.FINISH_BEATS[fin.beat];
  if (late < -RULES.FINISH_WINDOW) return; // a press before its time does nothing
  const ok = late <= RULES.FINISH_WINDOW;
  if (ok && !((inputs[fin.winner] | 0) & PRESS)) return;
  state.events.push({ type: 'finishBeat', beat: fin.beat, ok });
  fin.results.push(ok);
  if (!ok) { fail(state); return; }
  fin.beat += 1;
  if (fin.beat >= RULES.FINISH_BEATS.length) {
    state.phase = 'fatality';
    state.phaseTicks = 0;
    state.fighters[1 - fin.winner].action = FATALITIES.find((row) => row.id === fin.fatality).loserAction;
    state.fighters[1 - fin.winner].actionTick = 0;
    state.events.push({ type: 'fatality', id: fin.fatality });
  }
}

// The two phases that only wait.
export function updateFinishEnd(state) {
  const fin = state.finish;
  if (state.phase === 'fatality' && state.phaseTicks >= RULES.FATALITY_TICKS) toMatchEnd(state, fin.fatality);
  else if (state.phase === 'finishFail' && state.phaseTicks >= RULES.FINISH_FAIL_TICKS) toMatchEnd(state, null);
}
