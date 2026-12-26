import { IN, RULES, STAGE } from './constants.js';
import { getChar } from '../data/roster.js';
import { become } from './state.js';
import { clampToWalls, keepWithin, separate } from './boxes.js';
import { isShaken, setStatus } from './status.js';
import { callCarisma } from './carismi/index.js';
import { paceAt } from './hazards.js';
import { attackOf, becomesPair, getMove, isOutOfReach, pairPressed, spendPair, tryCommands, tryCancel, trySpecial, trySuper, trySwipeCancel, outcomeOpen } from './moves.js';

export const isActionable = (f) => ['idle', 'walkF', 'walkB', 'crouch'].includes(f.action);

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
// of the last hit, for 500 FEDE. The attacker is the one who is thrown into hitstun; not one who is dead and rising, or falls and lies there himself.
const breakerKey = (f) => (f.hitHeight === 'low' ? 'lowHeavy' : 'heavy');
const breaks = (state, f) => f.action === 'hitstun' && f.comboHits >= 2 && f.hitKind === 'normal'
  && f.meter >= RULES.BREAKER_COST && f.buf[breakerKey(f)] > 0 && !isOutOfReach(opponentOf(state, f));

// Before either fighter acts, so that it is the same on both sides. The throws first: two who break at once are both free.
export function updateBreakers(state) {
  const free = state.fighters.filter((f) => breaks(state, f));
  for (const f of free) {
    const att = opponentOf(state, f);
    become(att, 'hitstun', { stun: 24, vx: -8 * (Math.sign(f.x - att.x) || -f.facing) });
  }
  for (const f of free) {
    f.meter -= RULES.BREAKER_COST;
    f.buf[breakerKey(f)] = 0;
    become(f, 'idle', { invuln: 12, comboHits: 0, comboMoves: [], vx: 8 * (Math.sign(f.x - opponentOf(state, f).x) || -f.facing) });
    state.events.push({ type: 'breaker', idx: f.idx });
  }
}

// The two of a throw are both `held`, and it is the one with a move who has taken the other. Who is taken gets free with the same two buttons: they part, and nobody is hurt.
// After HOLD_TICKS it is a blow like any other (combat.js).
export function letGo(state) {
  for (const f of state.fighters) {
    become(f, 'idle', { vx: RULES.LET_GO * (Math.sign(f.x - opponentOf(state, f).x) || -f.facing) });
    spendPair(f, 'throw');
  }
  state.events.push({ type: 'letGo' });
}
export const takenOf = (state) => state.fighters.find((f) => f.action === 'held' && !f.moveId);
export function updateHold(state) { const f = takenOf(state); if (f && pairPressed(f, 'throw')) letGo(state); }

export const BUFS = ['light', 'heavy', 'lowLight', 'lowHeavy', 'special', 'super'];

// Per-tick state machine and own motion of the two. First time goes by for both, and then both act, so that what one sees of the other does not depend on who is player 1.
export function updateFighters(state) {
  const [a, b] = state.fighters; if (a.x !== b.x) state.left = a.x < b.x ? 0 : 1;
  for (const f of state.fighters) goOn(state, f);
  for (const f of state.fighters) {
    act(state, f);
    for (const k of BUFS) if (f.buf[k] > 0 && !(k === 'special' && outcomeOpen(f))) f.buf[k] -= 1;
  }
  // who was gone comes up again; if both do, each looks at where the other one was
  const up = state.fighters.filter((f) => attackOf(f)?.gone?.[1] === f.actionTick), out = up.map((f) => wayOut(state, f));
  up.forEach((f, i) => { Object.assign(f, out[i]); state.events.push({ type: 'comeUp', idx: f.idx }); });
}

// Where who is gone comes up, and how he looks: on the other side of the opponent, turned to him; or in front of him, if there is no room behind.
const ROOM = 12; // units between the two
export function wayOut(state, f) {
  const o = opponentOf(state, f), way = Math.sign(o.x - f.x) || f.facing, far = Math.floor((getChar(f.charId).stats.w + getChar(o.charId).stats.w + 1) / 2) + ROOM, x = o.x + way * far;
  return x >= STAGE.WALL_L && x <= STAGE.WALL_R ? { x, facing: -way } : { x: o.x - way * far, facing: way };
}

// It is over, and he has his feet on the ground: he may do what he wants, or, after a blow, he sees the stars. That is once a round, and not when the round is decided.
function recover(state, f) {
  const dizzy = state.phase === 'fight' && f.comboHits > 0 && isShaken(f);
  become(f, dizzy ? 'dizzy' : 'idle', { comboHits: 0, comboMoves: [], guarded: f.action === 'blockstun' });
  if (!dizzy) { f.safe = getChar(f.charId).stats.jumpSquat + 1; return; }
  Object.assign(f, { stun: RULES.DIZZY_TICKS, shock: 0, dazed: true }); state.events.push({ type: 'dizzy', idx: f.idx });
}
// He takes no command: what he presses, whatever it is, only wakes him sooner (step.js), and is no blow when he does.
function wake(f) {
  f.stun -= 1;
  if (f.stun > 0) return;
  become(f, 'idle'); for (const k of BUFS) f.buf[k] = 0;
}

// What goes on by itself, whatever is pressed.
function goOn(state, f) {
  if (f.invuln > 0) f.invuln -= 1;
  if (f.safe > 0) f.safe -= 1;
  if (f.action === 'risorge') return; // the Carisma runs the sequence
  f.actionTick += 1;
  // the guard is judged at the contact, so he may still go down or stand up in it (and turn: see physics)
  if (f.action === 'blockstun') f.crouching = (f.held & IN.DOWN) !== 0;
  if (f.action === 'hitstun' || f.action === 'blockstun') {
    if (f.stun > 0) f.stun -= 1;
    else if (f.y === 0) recover(state, f); // hit in the air he waits to land
  } else if (f.action === 'down') {
    if (f.hp > 0 && f.actionTick >= RULES.DOWN_TICKS) become(f, 'getup'); // without health he stays there
  } else if (f.action === 'getup' && f.actionTick >= RULES.GETUP_TICKS) recover(state, f);
  else if (f.action === 'dizzy' && state.phase === 'fight') wake(f);
}

// Turned to the other one as he was when the step began, before he does anything: on the tick on which he is free again he would do it the wrong way.
const turn = (state, f) => { f.facing = state.left === f.idx ? 1 : -1; };
// What cuts a blow short is turned too, the blow is not.
function cutShort(state, f, m) { const was = f.facing; turn(state, f); if (!(f.moveConnect !== null ? tryCancel(state, f, m) : trySwipeCancel(state, f, m))) f.facing = was; }

// How far he walks in a tick: some Carisma makes it more, and what lies there may make it less.
const walkOf = (state, f, units) => Math.floor(((units + (callCarisma(state, f, 'hurry') ?? 0)) * paceAt(state, f)) / 100);

function act(state, f) {
  const stats = getChar(f.charId).stats;
  if (f.action === 'jumpsquat') {
    turn(state, f);
    if (trySuper(state, f) || trySpecial(state, f)) return; // the jump is abandoned
    if (f.actionTick === stats.jumpSquat) {
      become(f, 'jump', { airAttackUsed: false, vy: stats.jumpVy, vx: f.jumpDir * stats.jumpVx });
    }
    return;
  }

  if (attackOf(f)?.still && (f.held || BUFS.some((k) => f.buf[k] === RULES.BUFFER_TICKS))) become(f, 'idle'); // he has moved: it is lost, and he does at once what is pressed
  if (f.action === 'attack') {
    const m = getMove(f);
    const active = m.active || 0;
    if (becomesPair(state, f, m)) return;
    if (m.advance && f.actionTick >= m.startup && f.actionTick < m.startup + active) {
      f.x += f.facing * m.advance;
    }
    if (m.lunge && f.actionTick < m.startup) f.x += f.facing * m.lunge; // a stride before the blow
    if (m.rise) {
      // take off on the first active tick, straight up whatever pushed him; physics lands it and arms `stun` with
      // landRecovery
      if (f.actionTick === m.startup) { f.vy = m.rise; f.vx = m.hop ? f.facing * m.hop : 0; } // `hop`: and forward
      else if (f.actionTick > m.startup && f.y === 0 && f.vy === 0) {
        if (f.stun > 0) f.stun -= 1;
        else become(f, 'idle');
      }
      if (f.action === 'attack') {
        cutShort(state, f, m);
        return;
      }
    } else {
      // A ground move is over at startup + active + recovery, and the fighter is free on that
      // very tick; an air move ends with its active ticks and the fighter keeps falling.
      const total = m.startup + active + (m.air ? 0 : m.recovery);
      if (f.actionTick < total) {
        // a move that connected can be cancelled by a buffered press, once hitstop is over
        cutShort(state, f, m);
        return;
      }
      become(f, m.air ? 'jump' : 'idle');
      if (m.gives && state.phase === 'fight') { setStatus(f, m.gives); state.events.push({ type: 'charged', idx: f.idx }); }
    }
  }

  if (f.action === 'jump') { tryCommands(state, f); return; }

  if (!isActionable(f)) return; // held, reeling, thrown, dizzy
  turn(state, f);
  if (tryCommands(state, f)) return;

  let action = 'idle';
  f.crouching = false;
  if (f.held & IN.UP) {
    action = 'jumpsquat';
    f.jumpDir = ((f.held & IN.RIGHT) ? 1 : 0) - ((f.held & IN.LEFT) ? 1 : 0);
  } else if (f.held & IN.DOWN) {
    action = 'crouch'; f.crouching = true;
  } else if (f.held & forwardBit(f)) {
    f.x += f.facing * walkOf(state, f, stats.walkF); action = 'walkF';
  } else if (f.held & backBit(state, f)) {
    f.x -= f.facing * walkOf(state, f, stats.walkB); action = 'walkB';
  }
  if (action !== f.action) { f.action = action; f.actionTick = 0; }
}

// One of them, by himself. Gives how much of his way the wall has eaten.
function move(state, f) {
  const m = attackOf(f);
  // In flight vx is the arc's velocity; otherwise it is knockback and fades by 1 per tick.
  const inFlight = f.action === 'jump' || f.action === 'knockdown' || !!(m && (m.air || (m.rise && f.actionTick >= m.startup)));
  if (f.y > 0 || f.vy !== 0) {
    f.x += f.vx; f.y += f.vy; f.vy -= getChar(f.charId).stats.gravity;
    if (f.y <= 0) {
      f.y = 0; f.vy = 0; state.events.push({ type: 'land', idx: f.idx, thrown: f.action === 'knockdown' });
      if (f.action === 'knockdown') {
        become(f, 'down', { vx: 0 });
      } else if (m && m.rise) {
        f.vx = 0; f.stun = m.landRecovery; // still attacking until the landing recovery is over
      } else if (inFlight) {
        become(f, 'idle', { vx: 0, airAttackUsed: false });
      }
    }
  } else {
    f.x += f.vx;
  }
  if (!inFlight) f.vx -= Math.sign(f.vx);
  const { x } = f;
  clampToWalls(f);
  return x - f.x;
}

export const places = (state) => state.fighters.map((f) => f.x);

// Positions, gravity, landing, walls, pushboxes, distance, facing. `from`: the places at the beginning of the step.
export function physics(state, from = places(state)) {
  const eaten = state.fighters.map((f) => move(state, f)); // both, before one of them pushes the other
  // wall pushback: what the wall eats of a strike's push moves the attacker back instead
  for (const f of state.fighters) {
    const o = opponentOf(state, f);
    if (f.struck && (f.action === 'hitstun' || f.action === 'blockstun') && o.y === 0) o.x -= eaten[f.idx];
    if (f.vx === 0) f.struck = false;
  }
  for (const f of state.fighters) clampToWalls(f);
  separate(state);
  keepWithin(state, from);
  for (const f of state.fighters) if (f.y === 0 && (isActionable(f) || f.action === 'blockstun')) f.facing = Math.sign(opponentOf(state, f).x - f.x) || f.facing;
}
