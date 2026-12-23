import { getChar } from '../data/roster.js';
import { STAGE } from './constants.js';
import { getMove } from './moves.js';
import { projectileBox } from './projectiles.js';

// What a fighter leaves on the floor for the other to step on: { owner, move, x, y, w, h, life }, x the centre of
// the box and y its bottom, as in a projectile.
export const hazardBox = projectileBox;
// Its numbers.
export const hazardOf = (state, h) => getChar(state.fighters[h.owner].charId).moves[h.move].hazard;

export function spawnHazard(state, owner, moveId) {
  const f = state.fighters[owner], z = getChar(f.charId).moves[moveId].hazard;
  const mine = state.hazards.filter((h) => h.owner === owner && h.move === moveId);
  if (mine.length >= z.max) state.hazards.splice(state.hazards.indexOf(mine[0]), 1); // the oldest goes
  const x = Math.max(STAGE.WALL_L, Math.min(STAGE.WALL_R, f.x + f.facing * z.x));
  state.hazards.push({ owner, move: moveId, x, y: z.y, w: z.w, h: z.h, life: z.life });
}

// Every hazard gets older and the old ones go; then the ones left on this tick appear.
export function updateHazards(state) {
  for (const h of state.hazards) h.life -= 1;
  state.hazards = state.hazards.filter((h) => h.life > 0);
  for (const f of state.fighters) {
    const m = f.action === 'attack' ? getMove(f) : null;
    if (m && m.hazard && f.actionTick === m.startup) spawnHazard(state, f.idx, f.moveId);
  }
}
