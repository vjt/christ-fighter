import { getChar } from '../data/roster.js';
import { callCarisma } from './carismi/index.js';
import { IN, IN_SWIPES, RULES, SWIPE_TICKS } from './constants.js';
import { become } from './state.js';

export function getMove(f) {
  return f.moveId ? getChar(f.charId).moves[f.moveId] || null : null;
}

// The move he is doing, or null: not the throw he holds somebody with.
export const attackOf = (f) => (f.action === 'attack' ? getMove(f) : null);

// What a move hits with: itself, what it throws, what it leaves on the floor, or a second body. Damage, hitstop and the rest are there.
export const strikeOf = (move) => move.projectile || move.hazard || move.helper || move;
// Whether it can hit anybody at all: not the chimney, the Moltiplicazione or the Trasfigurazione.
export const strikes = (move) => !!(move.hitbox || move.projectile || move.hazard?.damage || move.helper);
// How hard a hit lands, for who draws it and who plays it: the hitstop of the move, from 4 (a jab) to 20 (the coils).
export const forceOf = (hit, state) => strikeOf(getChar(state.fighters[hit.attacker].charId).moves[hit.move]).hitstop;

export function movePhase(f, move) {
  const active = move.active || 0;
  if (f.actionTick < move.startup) return 'startup';
  if (f.actionTick < move.startup + active) return 'active';
  return 'recovery';
}

// Thrown, on the ground or getting up: nothing touches him.
export const isFallen = (f) => ['knockdown', 'down', 'getup'].includes(f.action);

// A super on him would pass over him: he falls, he lies there, or he is dead and rising. Not in `getup`: by the time the
// super lands he is on his feet.
export const isOutOfReach = (f) => f.action === 'knockdown' || f.action === 'down' || f.action === 'risorge';

// Cannot be hit: during a move's `invuln: [from, to]` action ticks, or while `f.invuln` runs.
export function isInvulnerable(f) {
  if (f.invuln > 0) return true;
  const m = attackOf(f);
  return !!(m?.invuln && f.actionTick >= m.invuln[0] && f.actionTick <= m.invuln[1]);
}

// Not on the stage, from a tick of his move to another (`gone`): nobody touches him, he is in nobody's way, and he is not seen.
export function isGone(f) {
  const { gone } = attackOf(f) || {};
  return !!gone && f.actionTick >= gone[0] && f.actionTick <= gone[1];
}

// In the active ticks of a move that has `flag`.
export function inActive(f, flag) {
  const m = attackOf(f);
  return !!(m?.[flag] && movePhase(f, m) === 'active');
}

// Projectiles pass through a fighter during the active ticks of a `projInvuln` move.
export const ignoresProjectiles = (f) => inActive(f, 'projInvuln');

export function hasLiveProjectile(state, idx) {
  return state.projectiles.some((p) => p.owner === idx);
}

// Direction of a special as it is pressed: 'n' 'l' 'r' 'u' 'd'. What is forward is known when the move
// starts: a press may wait in the buffer while the fighters change sides.
// A swipe bit wins over the held direction; a held diagonal gives the vertical.
export function specialDir(bits) {
  let up, down, left, right;
  if (bits & IN_SWIPES) {
    up = bits & IN.SW_UP; down = bits & IN.SW_DOWN; left = bits & IN.SW_LEFT; right = bits & IN.SW_RIGHT;
  } else {
    up = bits & IN.UP; down = bits & IN.DOWN; left = bits & IN.LEFT; right = bits & IN.RIGHT;
  }
  if (up) return 'u';
  if (down) return 'd';
  return right ? 'r' : left ? 'l' : 'n';
}

// stance: 'stand' | 'crouch' | 'air'
export function startMove(state, f, moveId, stance = 'stand') {
  become(f, 'attack', { moveId, armorUsed: 0, crouching: stance === 'crouch' });
  if (stance === 'air') f.airAttackUsed = true; // one air attack per jump
  state.events.push({ type: 'swing', idx: f.idx, move: moveId });
}

// What he has only one of (`only`), as long as it is not in his hands: it lies there, it runs, or his Carisma has it.
export const isAway = (state, f, id) => !!getChar(f.charId).moves[id]?.only && (!!callCarisma(state, f, 'lacks', id) || [state.hazards, state.bodies].some((list) => list.some((p) => p.owner === f.idx && p.move === id)));

// A press that waits begins move `id`, if there is one.
function begin(state, f, key, id, stance) {
  if (f.buf[key] <= 0 || !id) return false;
  f.buf[key] = 0; startMove(state, f, id, stance);
  return true;
}

// The special the pending press selects: a direction with no move, or with one that is away, falls back to neutral. null if it cannot start now.
function specialMoveId(state, f) {
  const sp = getChar(f.charId).commands.special;
  const side = { [f.facing === 1 ? 'r' : 'l']: 'f', [f.facing === 1 ? 'l' : 'r']: 'b' }[f.buf.sdir] || f.buf.sdir;
  const id = !sp[side] || isAway(state, f, sp[side]) ? sp.n : sp[side];
  const m = getChar(f.charId).moves[id];
  if (m.projectile && hasLiveProjectile(state, f.idx)) return null; // one projectile at a time
  return id;
}

// Spends a full FEDE bar: the screen freezes for 40 ticks and the super plays. Not on who is out of reach: then the
// press is spent and the FEDE is not, from neutral as in a cancel.
export function trySuper(state, f) {
  if (f.buf.super <= 0 || f.meter < RULES.METER_MAX) return false;
  f.buf.super = 0;
  if (isOutOfReach(state.fighters[1 - f.idx])) return false;
  f.meter = 0;
  startMove(state, f, getChar(f.charId).commands.super, 'stand');
  state.freeze = RULES.FLASH_TICKS;
  state.events.push({ type: 'superflash', idx: f.idx });
  return true;
}

// From the ground (free, or abandoning a jump squat).
export const trySpecial = (state, f) => begin(state, f, 'special', specialMoveId(state, f), 'stand');

// The command of each button on the ground, by its name in `buf`.
const SLOTS = { light: 'light', heavy: 'heavy', lowLight: 'kickLight', lowHeavy: 'kickHeavy' };
// Two buttons pressed together are a move of their own, by its id: no more than `within` ticks from one to the other. For each of them `buf` has the tick of the match it was pressed at
// (`lightAt`): the buffers would not do, they stand still in a hitstop, and two presses far apart would look like one. `alone`: only standing, and with no direction.
const PAIRS = { throw: { buttons: ['light', 'lowLight'], within: RULES.THROW_WINDOW }, glory: { buttons: ['heavy', 'lowHeavy'], within: RULES.THROW_WINDOW, alone: true } };
const together = ({ buf, held, crouching }, { buttons: [a, b], within, alone }) => Math.abs(buf[`${a}At`] - buf[`${b}At`]) <= within && !(alone && (held || crouching));
export const pairPressed = (f, id) => PAIRS[id].buttons.every((b) => f.buf[b] > 0) && together(f, PAIRS[id]);
export function spendPair(f, id) { for (const b of PAIRS[id].buttons) f.buf[b] = 0; }
function startPair(state, f, id) {
  spendPair(f, id); f.buf.special = 0; // one that waited is older than this
  startMove(state, f, id, 'stand');
  return true;
}
// Whether the last press of that button began what he is doing: a blow of its own, which has spent it, or a special it was pressed for, by a motion of the stick. It is not spent by that one, and counts down with it.
function begunBy(f, move, button) {
  const { stand, crouch } = getChar(f.charId).commands;
  if (move.kind === 'normal') return f.buf[button] === 0 && [stand, crouch].some((c) => c[SLOTS[button]] === f.moveId);
  return move.kind === 'special' && f.buf[button] > 0 && f.buf[button] <= RULES.BUFFER_TICKS - f.actionTick;
}
// The first of the two starts its blow at once, so that a quick blow is as quick as ever. If the other one comes in time, and the blow has touched nobody,
// that blow becomes the move of the two.
export function becomesPair(state, f, move) {
  if (move.air || f.moveConnect !== null) return false;
  const now = (button) => f.buf[button] === RULES.BUFFER_TICKS;
  for (const [id, pair] of Object.entries(PAIRS)) {
    const [a, b] = pair.buttons;
    if (together(f, pair) && ((now(b) && begunBy(f, move, a)) || (now(a) && begunBy(f, move, b)))) return startPair(state, f, id);
  }
  return false;
}

// Pending presses, in priority order. Only the commands that exist are wired; an unwired
// press just waits in the buffer. The stance picks the command table.
export function tryCommands(state, f) {
  const cmds = getChar(f.charId).commands;
  let stance;
  if (f.action === 'jump') {
    if (f.airAttackUsed) return false;
    stance = 'air';
  } else {
    if (trySuper(state, f) || trySpecial(state, f)) return true;
    for (const id of Object.keys(PAIRS)) if (pairPressed(f, id)) return startPair(state, f, id);
    stance = (f.held & IN.DOWN) ? 'crouch' : 'stand';
  }
  // The high buttons are the arms, the low buttons the legs; DOWN (the stance) is what crouches.
  // In the air either pair gives the air move.
  const air = stance === 'air';
  const c = cmds[stance];
  return [
    ['heavy', c.heavy], ['lowHeavy', air ? c.heavy : c.kickHeavy],
    ['light', c.light], ['lowLight', air ? c.light : c.kickLight],
  ].some(([key, id]) => begin(state, f, key, id, stance));
}

// A normal on the ground that may still connect: a special pressed now waits for the outcome.
export function outcomeOpen(f) {
  const m = attackOf(f);
  return !!m && m.kind === 'normal' && !m.air && f.moveConnect === null && movePhase(f, m) !== 'recovery';
}

// A ground normal that has missed gives way to a special for as long as a swipe that began on its button
// can still be recognised. A throw gives way only until its hands are out: later, who misses pays for it, and with a special
// at the end a missed throw would be worth more than one that takes.
export function trySwipeCancel(state, f, move) {
  if (move.kind === 'throw') return f.actionTick <= move.startup && trySpecial(state, f);
  if (move.kind !== 'normal' || move.air) return false;
  const missedAt = move.startup + move.active;
  if (f.actionTick < missedAt || f.actionTick > Math.max(missedAt, SWIPE_TICKS)) return false;
  return trySpecial(state, f);
}

// A move that has connected (hit or block) can be interrupted by a buffered press its data
// allows: the special button -> a special, a strong button -> the heavy blow of the same
// stance, a quick one -> `chain`.
export function tryCancel(state, f, move) {
  const cmds = getChar(f.charId).commands;
  const stance = (f.held & IN.DOWN) ? 'crouch' : 'stand'; // the live stick, as in tryCommands
  if (move.cancel.includes('super') && trySuper(state, f)) return true;
  if (move.cancel.includes('special') && trySpecial(state, f)) return true;
  if (move.cancel.includes('heavy') && ['heavy', 'lowHeavy'].some((key) => begin(state, f, key, cmds[stance][SLOTS[key]], stance))) return true;
  // a chain is pressed with the light button of the move's own limb (arms or legs), and is in the same stance
  return begin(state, f, move.height === 'low' ? 'lowLight' : 'light', move.chain, f.crouching ? 'crouch' : 'stand');
}
