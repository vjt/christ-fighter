import { getChar } from '../data/roster.js';
import { STAGE } from './constants.js';
import { attackOf } from './moves.js';
import { callCarisma } from './carismi/index.js';

// A second body: { owner, move, x, facing, tick }. A move of its owner calls it (`helper` in its data), or his Carisma does, and it comes out `x` before him; `from: 'behind'`, `x` behind the other one, turned to him. It has a startup, active ticks and a recovery of its own, strikes once, and
// goes. Nobody touches it and it is in nobody's way. One at a time for each fighter.
export const bodyOf = (state, idx) => state.bodies.find((b) => b.owner === idx);
export const helperOf = (state, { owner, move }) => getChar(state.fighters[owner].charId).moves[move].helper;
export const isStriking = (state, b) => { const { startup, active } = helperOf(state, b); return b.tick >= startup && b.tick < startup + active; };
export function bodyBox(state, b) {
  const { x, y, w, h } = helperOf(state, b).hitbox, l = b.x + b.facing * x - w / 2;
  return { l, r: l + w, b: y, t: y + h };
}

function callBody(state, f, move) {
  if (bodyOf(state, f.idx)) return;
  const { from, x } = getChar(f.charId).moves[move].helper, behind = from === 'behind', at = (behind ? state.fighters[1 - f.idx].x : f.x) + f.facing * x;
  state.bodies.push({ owner: f.idx, move, x: Math.max(STAGE.WALL_L, Math.min(STAGE.WALL_R, at)), facing: behind ? -f.facing : f.facing, tick: 0 });
  state.events.push({ type: 'body', idx: f.idx, move });
}
// Its owner has been struck: it goes, if it has not begun to strike.
export function dropBody(state, idx) { state.bodies = state.bodies.filter((b) => b.owner !== idx || b.tick >= helperOf(state, b).startup); }

// Each goes on, those that are done go, and then the ones called on this tick appear; none when the round is over.
export function updateBodies(state) {
  for (const b of state.bodies) { b.tick += 1; b.x += b.facing * (helperOf(state, b).vx || 0); }
  state.bodies = state.bodies.filter((b) => { const { startup, active, recovery } = helperOf(state, b); return b.tick < startup + active + recovery && b.x >= STAGE.WALL_L && b.x <= STAGE.WALL_R; });
  if (state.phase !== 'fight') return;
  for (const f of state.fighters) { const m = attackOf(f), move = m?.helper && f.actionTick === m.startup ? f.moveId : callCarisma(state, f, 'calls'); if (move) callBody(state, f, move); }
}
