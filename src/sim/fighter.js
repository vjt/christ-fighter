import { IN, RULES, STAGE } from './constants.js';
import { getChar } from '../data/roster.js';
import { clampToWalls, keepWithin, separate } from './boxes.js';
import { becomesThrow, bothQuick, getMove, tryCommands, tryCancel, trySpecial, trySuper, trySwipeCancel, outcomeOpen } from './moves.js';

export function createFighter(idx, charId) {
  const c = getChar(charId);
  return {
    idx, charId,
    x: STAGE.START_X[idx], y: 0, vx: 0, vy: 0, facing: idx === 0 ? 1 : -1,
    hp: c.stats.hp, meter: 0,
    action: 'idle', actionTick: 0,
    moveId: null, moveConnect: null,
    stun: 0, invuln: 0, crouching: false,
    jumpDir: 0, airAttackUsed: false,
    held: 0,
    buf: { light: 0, heavy: 0, lowLight: 0, lowHeavy: 0, special: 0, super: 0, sdir: 'n', lightAt: 0, lowLightAt: 0 },
    armorUsed: 0, // hits the current move has absorbed
    status: { poison: 0 }, // ticks left
    comboHits: 0, comboMoves: [], hitHeight: 'high', hitKind: null,
    struck: false, // the push it is sliding with came from a strike, not from a projectile
    carisma: {},
    ai: null,
  };
}

export function isActionable(f) {
  return f.action === 'idle' || f.action === 'walkF' || f.action === 'walkB' || f.action === 'crouch';
}

export function opponentOf(state, f) {
  return state.fighters[1 - f.idx];
}

export function forwardBit(f) {
  return f.facing === 1 ? IN.RIGHT : IN.LEFT;
}

export function backBit(state, f) {
  return f.facing === 1 ? IN.LEFT : IN.RIGHT;
}

// Combo breaker: in a combo of two or more normals, the heavy button of the height
// of the last hit, for 500 FEDE. The attacker is the one who is thrown into hitstun; not one who is dead and rising.
const breakerKey = (f) => (f.hitHeight === 'low' ? 'lowHeavy' : 'heavy');
const breaks = (state, f) => f.action === 'hitstun' && f.comboHits >= 2 && f.hitKind === 'normal'
  && f.meter >= RULES.BREAKER_COST && f.buf[breakerKey(f)] > 0 && opponentOf(state, f).action !== 'risorge';

// Before either fighter acts, so that it is the same on both sides. The throws first: two who break at once are both free.
export function updateBreakers(state) {
  const free = state.fighters.filter((f) => breaks(state, f));
  for (const f of free) {
    const att = opponentOf(state, f);
    att.action = 'hitstun'; att.actionTick = 0; att.stun = 24; att.moveId = null; att.moveConnect = null;
    att.crouching = false; att.vx = -8 * (Math.sign(f.x - att.x) || -f.facing);
  }
  for (const f of free) {
    f.meter -= RULES.BREAKER_COST;
    f.buf[breakerKey(f)] = 0;
    f.action = 'idle'; f.actionTick = 0; f.stun = 0; f.invuln = 12;
    f.comboHits = 0; f.comboMoves = []; f.vx = 8 * (Math.sign(f.x - opponentOf(state, f).x) || -f.facing);
    state.events.push({ type: 'breaker', idx: f.idx });
  }
}

// The two of a throw are both `held`, and it is the one with a move who has taken the other. Who is taken gets free with the same two buttons: they part, and nobody is hurt.
// After HOLD_TICKS it is a blow like any other (combat.js).
export function letGo(state) {
  for (const f of state.fighters) {
    Object.assign(f, { action: 'idle', actionTick: 0, moveId: null, moveConnect: null, crouching: false, vx: RULES.LET_GO * (Math.sign(f.x - opponentOf(state, f).x) || -f.facing) });
    f.buf.light = 0; f.buf.lowLight = 0;
  }
  state.events.push({ type: 'letGo' });
}
export const takenOf = (state) => state.fighters.find((f) => f.action === 'held' && !f.moveId);
export function updateHold(state) { const f = takenOf(state); if (f && bothQuick(f)) letGo(state); }

export const BUFS = ['light', 'heavy', 'lowLight', 'lowHeavy', 'special', 'super'];

// Per-tick state machine and own motion of one fighter.
export function updateFighter(state, f) {
  act(state, f);
  for (const k of BUFS) if (f.buf[k] > 0 && !(k === 'special' && outcomeOpen(f))) f.buf[k] -= 1;
}

function act(state, f) {
  if (f.invuln > 0) f.invuln -= 1;
  if (f.action === 'risorge') return; // the Carisma runs the sequence
  const stats = getChar(f.charId).stats;
  f.actionTick += 1;
  if (f.action === 'held') return;

  // the guard is judged at the contact, so he may still go down or stand up in it (and turn: see physics)
  if (f.action === 'blockstun') f.crouching = (f.held & IN.DOWN) !== 0;
  if (f.action === 'hitstun' || f.action === 'blockstun') {
    if (f.stun > 0) { f.stun -= 1; return; }
    if (f.y > 0) return; // hit in the air: wait to land
    f.action = 'idle'; f.actionTick = 0;
    f.comboHits = 0; f.comboMoves = [];
  }

  if (f.action === 'knockdown') return;
  if (f.action === 'down') {
    // without health he stays there
    if (f.hp > 0 && f.actionTick >= RULES.DOWN_TICKS) { f.action = 'getup'; f.actionTick = 0; }
    return;
  }
  if (f.action === 'getup') {
    if (f.actionTick < RULES.GETUP_TICKS) return;
    f.action = 'idle'; f.actionTick = 0; f.comboHits = 0; f.comboMoves = [];
  }

  if (f.action === 'jumpsquat') {
    if (trySuper(state, f) || trySpecial(state, f)) return; // the jump is abandoned
    if (f.actionTick === stats.jumpSquat) {
      f.action = 'jump'; f.actionTick = 0; f.airAttackUsed = false;
      f.vy = stats.jumpVy; f.vx = f.jumpDir * stats.jumpVx;
    }
    return;
  }

  if (f.action === 'attack') {
    const m = getMove(f);
    const active = m.active || 0;
    if (becomesThrow(state, f, m)) return;
    if (m.advance && f.actionTick >= m.startup && f.actionTick < m.startup + active) {
      f.x += f.facing * m.advance;
    }
    if (m.lunge && f.actionTick < m.startup) f.x += f.facing * m.lunge; // a stride before the blow
    if (m.rise) {
      // take off on the first active tick, straight up whatever pushed him; physics lands it and arms `stun` with
      // landRecovery
      if (f.actionTick === m.startup) { f.vy = m.rise; f.vx = 0; }
      else if (f.actionTick > m.startup && f.y === 0 && f.vy === 0) {
        if (f.stun > 0) f.stun -= 1;
        else { f.moveId = null; f.moveConnect = null; f.actionTick = 0; f.action = 'idle'; }
      }
      if (f.action === 'attack') {
        if (f.moveConnect !== null) tryCancel(state, f, m);
        return;
      }
    } else {
      // A ground move is over at startup + active + recovery, and the fighter is free on that
      // very tick; an air move ends with its active ticks and the fighter keeps falling.
      const total = m.startup + active + (m.air ? 0 : m.recovery);
      if (f.actionTick < total) {
        // a move that connected can be cancelled by a buffered press, once hitstop is over
        if (f.moveConnect !== null) tryCancel(state, f, m);
        else trySwipeCancel(state, f, m);
        return;
      }
      f.moveId = null; f.moveConnect = null; f.actionTick = 0;
      f.action = m.air ? 'jump' : 'idle';
    }
  }

  if (f.action === 'jump') { tryCommands(state, f); return; }

  if (!isActionable(f)) return;
  if (tryCommands(state, f)) return;

  let action = 'idle';
  f.crouching = false;
  if (f.held & IN.UP) {
    action = 'jumpsquat';
    f.jumpDir = ((f.held & IN.RIGHT) ? 1 : 0) - ((f.held & IN.LEFT) ? 1 : 0);
  } else if (f.held & IN.DOWN) {
    action = 'crouch'; f.crouching = true;
  } else if (f.held & forwardBit(f)) {
    f.x += f.facing * stats.walkF; action = 'walkF';
  } else if (f.held & backBit(state, f)) {
    f.x -= f.facing * stats.walkB; action = 'walkB';
  }
  if (action !== f.action) { f.action = action; f.actionTick = 0; }
}

export const places = (state) => state.fighters.map((f) => f.x);

// Positions, gravity, landing, walls, pushboxes, distance, facing. `from`: the places at the beginning of the step.
export function physics(state, from = places(state)) {
  for (const f of state.fighters) {
    const m = f.action === 'attack' ? getMove(f) : null;
    // In flight vx is the arc's velocity; otherwise it is knockback and fades by 1 per tick.
    const inFlight = f.action === 'jump' || f.action === 'knockdown' || !!(m && (m.air || (m.rise && f.actionTick >= m.startup)));
    if (f.y > 0 || f.vy !== 0) {
      f.x += f.vx; f.y += f.vy; f.vy -= getChar(f.charId).stats.gravity;
      if (f.y <= 0) {
        f.y = 0; f.vy = 0; state.events.push({ type: 'land', idx: f.idx, thrown: f.action === 'knockdown' });
        if (f.action === 'knockdown') {
          f.vx = 0; f.action = 'down'; f.actionTick = 0;
        } else if (m && m.rise) {
          f.vx = 0; f.stun = m.landRecovery; // still attacking until the landing recovery is over
        } else if (inFlight) {
          f.vx = 0; f.action = 'idle'; f.actionTick = 0;
          f.moveId = null; f.moveConnect = null; f.airAttackUsed = false;
        }
      }
    } else {
      f.x += f.vx;
    }
    if (!inFlight) f.vx -= Math.sign(f.vx);
    const x = f.x;
    clampToWalls(f);
    // wall pushback: what the wall eats of a strike's push moves the attacker back instead
    const o = opponentOf(state, f);
    if (f.struck && (f.action === 'hitstun' || f.action === 'blockstun') && o.y === 0) o.x -= x - f.x;
    if (f.vx === 0) f.struck = false;
  }
  for (const f of state.fighters) clampToWalls(f);
  separate(state);
  keepWithin(state, from);
  const [a, b] = state.fighters;
  for (const f of state.fighters) {
    if (f.y === 0 && (isActionable(f) || f.action === 'blockstun')) {
      const o = f === a ? b : a;
      if (o.x > f.x) f.facing = 1;
      else if (o.x < f.x) f.facing = -1;
    }
  }
}
