import { RULES } from './constants.js';
import { startRound } from './match.js';
import { become } from './state.js';
import { BUFS, letGo, physics, places, takenOf, updateFighters } from './fighter.js';
import { findFatality, startFinish, updateFinish, updateFinishEnd } from './finish.js';
import { updateProjectiles } from './projectiles.js';
import { updateHazards } from './hazards.js';
import { updateDoubles } from './doubles.js';
import { getChar } from '../data/roster.js';
import { callCarisma } from './carismi/index.js';

// Round flow: intro -> fight -> ko | timeup -> next intro | matchEnd.

// Ends the round now: `how` is 'ko' or 'timeup'; winnerIdx is null for a draw.
export function endRound(state, winnerIdx, how) {
  state.phase = how;
  state.roundHow = how;
  state.phaseTicks = 0;
  state.freeze = 0; // no super flash holds up the end
  state.roundWinner = winnerIdx;
  if (takenOf(state)) letGo(state); // the time was up before he was thrown
  for (const f of state.fighters) if (f.action === 'dizzy') become(f, 'idle'); // he would stay so: nobody wakes when the round is over
  state.events.push({ type: 'roundEnd', winner: winnerIdx });
}

// Step 14: zero health first (KO or double KO), then the timer.
export function checkRoundEnd(state) {
  const [a, b] = state.fighters;
  // a Carisma may cancel the death (and keeps cancelling it while it runs)
  const dead = state.fighters.filter((f) => f.hp === 0 && !callCarisma(state, f, 'onLethal'));
  if (dead.length) {
    for (const f of dead) state.events.push({ type: 'ko', loser: f.idx });
    endRound(state, dead.length === 2 ? null : 1 - dead[0].idx, 'ko');
    return;
  }
  // a Carisma that stops the clock stops its end too: a blow on the last tick may still be answered
  if (state.timer <= 0 && !state.fighters.some((f) => callCarisma(state, f, 'timerStopped'))) {
    const max0 = getChar(a.charId).stats.hp, max1 = getChar(b.charId).stats.hp;
    const l = a.hp * max1, r = b.hp * max0;
    endRound(state, l > r ? 0 : l < r ? 1 : null, 'timeup');
  }
}

// What the end of this round leads to: the score with it, whether the match is over, who won it, and the
// finisher he may do (won by a KO in the last round).
function outcome(state) {
  const w = state.roundWinner, wins = state.wins.map((n, i) => n + (i === w ? 1 : 0)), [w0, w1] = wins;
  const over = w0 >= RULES.ROUNDS_TO_WIN || w1 >= RULES.ROUNDS_TO_WIN || state.round >= RULES.MAX_ROUNDS;
  const winner = !over || w0 === w1 ? null : w0 > w1 ? 0 : 1;
  const row = winner !== null && state.roundHow === 'ko' && w === winner
    ? findFatality(state.fighters[winner].charId, state.fighters[1 - winner].charId) : null;
  return { wins, over, winner, row };
}

// 'ko' and 'timeup': the round is decided, the bodies go on without anybody at the controls. Who was thrown
// falls and lies there, who was hitting ends his move, projectiles fly on and traps stay; nothing hits any more. A loser
// who is about to be finished gets up again, dazed.
function updateAftermath(state) {
  for (const f of state.fighters) {
    f.held = 0;
    for (const k of BUFS) f.buf[k] = 0;
  }
  if (state.hitstop > 0) { state.hitstop -= 1; return; }
  const from = places(state);
  updateFighters(state);
  physics(state, from);
  updateProjectiles(state);
  updateHazards(state);
  updateDoubles(state);
  if (state.phase !== 'ko' || !outcome(state).row) return;
  const loser = state.fighters[1 - state.roundWinner];
  if (loser.action === 'down' && loser.actionTick >= RULES.DOWN_TICKS) become(loser, 'getup');
  else if (loser.action === 'idle') become(loser, 'dizzy');
}

function finishRound(state) {
  const { wins, over, winner, row } = outcome(state);
  state.wins = wins;
  state.projectiles = []; state.hazards = []; state.doubles = [];
  if (over) {
    if (row) { startFinish(state, winner, row); return; }
    state.phase = 'matchEnd';
    state.phaseTicks = 0;
    const forgiven = winner !== null && state.roundHow === 'ko' && !getChar(state.fighters[winner].charId).canFinish;
    state.result = { winner, fatality: null, forgiven };
    state.events.push({ type: 'matchEnd' });
  } else {
    state.round += 1;
    startRound(state);
  }
}

// Every phase but 'fight'. phaseTicks has already been incremented.
export function updateRoundFlow(state, inputs = [0, 0]) {
  for (const f of state.fighters) {
    for (const k of BUFS) if (f.buf[k] > 0) f.buf[k] -= 1;
  }
  switch (state.phase) {
    case 'intro':
      if (state.phaseTicks === 1) state.events.push({ type: 'round', n: state.round });
      if (state.phaseTicks >= RULES.INTRO_TICKS) { state.phase = 'fight'; state.phaseTicks = 0; }
      break;
    case 'ko':
    case 'timeup':
      updateAftermath(state);
      if (state.phaseTicks >= RULES.KO_TICKS) finishRound(state);
      break;
    case 'finish':
      updateFinish(state, inputs);
      break;
    case 'fatality':
    case 'finishFail':
      updateFinishEnd(state);
      break;
    default:
      break;
  }
}
