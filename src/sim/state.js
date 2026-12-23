import { STAGE } from './constants.js';
import { getChar } from '../data/roster.js';
import { noStatus } from './status.js';

// The state of a fighter: all there is in it, how a round begins, and how he goes from one thing to the next.

// A fighter at the beginning of a round. What he brings with him from the round before is in the first line, all the rest is new; at the beginning of a match he brings nothing.
export function freshRound({ idx, charId, meter = 0, carisma = {} }) {
  return {
    idx, charId,
    x: STAGE.START_X[idx], y: 0, vx: 0, vy: 0, facing: idx === 0 ? 1 : -1,
    hp: getChar(charId).stats.hp, meter,
    action: 'idle', actionTick: 0,
    moveId: null, moveConnect: null,
    stun: 0, invuln: 0, crouching: false,
    safe: 0, guarded: false, // ticks in which he is himself again and nothing that no guard stops takes him, so that he can jump first; and whether he had guarded
    jumpDir: 0, airAttackUsed: false,
    held: 0,
    buf: { light: 0, heavy: 0, lowLight: 0, lowHeavy: 0, special: 0, super: 0, sdir: 'n', lightAt: 0, heavyAt: 0, lowLightAt: 0, lowHeavyAt: 0 },
    armorUsed: 0, // hits the current move has absorbed
    status: noStatus(), // ticks left of each (status.js)
    shock: 0, dazed: false, // the damage he has not got over yet, and whether he has been dizzy in this round
    comboHits: 0, comboMoves: [], hitHeight: 'high', hitKind: null,
    struck: false, // the push it is sliding with came from a strike, not from a projectile
    carisma,
    ai: null, // what the computer that plays him remembers (cpu.js): of this round alone
  };
}
export const createFighter = (idx, charId) => freshRound({ idx, charId });

// Whatever he was doing is over, and he does `action`, from its first tick. `more`: what else changes with it.
export function become(f, action, more) {
  Object.assign(f, { action, actionTick: 0, moveId: null, moveConnect: null, stun: 0, crouching: false }, more);
}
