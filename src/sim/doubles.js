import { getChar } from '../data/roster.js';
import { STAGE } from './constants.js';
import { hurtbox, overlap } from './boxes.js';
import { attackOf, getMove } from './moves.js';
import { nextRandom } from './rng.js';

// La Moltiplicazione: for a while there are more of him, and one is true. A double is { owner, dx, life }: it is its owner, `dx` farther on, in the same pose on the same tick, and it
// stops at the walls. It hurts nobody and stops nobody. The first blow that touches it takes it away, and goes on; a projectile is spent on it, if it is not heavy. All of them go when he is hit.
export const doubleX = (state, { owner, dx }) => Math.max(STAGE.WALL_L, Math.min(STAGE.WALL_R, state.fighters[owner].x + dx));
export const doublesOf = (state, idx) => state.doubles.filter((d) => d.owner === idx);

function drop(state, gone) {
  state.doubles = state.doubles.filter((d) => !gone.includes(d));
  for (const d of gone) state.events.push({ type: 'undouble', idx: d.owner, x: doubleX(state, d) });
}
export const dropDoubles = (state, idx) => drop(state, doublesOf(state, idx));

// Those of `def` that `box` touches: they go. Gives how many.
export function strikeDoubles(state, def, box) {
  const struck = doublesOf(state, def.idx).filter((d) => { const hb = hurtbox({ ...def, x: doubleX(state, d) }, getChar(def.charId)); return hb && overlap(box, hb); });
  if (struck.length) drop(state, struck);
  return struck.length;
}

// Where they stand, counted in steps before him: the true one is behind them, between them, or ahead. Nobody knows which, so it is a roll among those for which there is room, on his side of the other one: one for all who
// call them on this tick, or who is player 1 would matter.
const STANDS = [[-1, -2], [-1, 1], [1, 2]];
function appear(state, f, { apart, life }, roll) {
  const o = state.fighters[1 - f.idx], room = (getChar(f.charId).stats.w + getChar(o.charId).stats.w) / 2, at = (n) => f.x + f.facing * n * apart;
  const fit = STANDS.filter((ns) => ns.every((n) => at(n) >= STAGE.WALL_L && at(n) <= STAGE.WALL_R && (o.x - at(n)) * f.facing >= room)), stands = fit.length ? fit : [STANDS[0]];
  dropDoubles(state, f.idx);
  for (const n of stands[roll % stands.length]) state.doubles.push({ owner: f.idx, dx: f.facing * n * apart, life });
  state.events.push({ type: 'doubles', idx: f.idx });
}

export function updateDoubles(state) {
  for (const d of state.doubles) d.life -= 1;
  drop(state, state.doubles.filter((d) => d.life <= 0));
  const calling = state.fighters.filter((f) => attackOf(f)?.doubles && f.actionTick === getMove(f).startup); if (!calling.length) return;
  const roll = nextRandom(state); for (const f of calling) appear(state, f, getMove(f).doubles, roll);
}
