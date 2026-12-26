import { getChar } from '../data/roster.js';
import { STAGE } from './constants.js';
import { thingBox } from './boxes.js';
import { attackOf, isGone } from './moves.js';

// What a fighter leaves on the floor for the other to step on: { owner, move, x, y, w, h, life }, x the centre of
// the box and y its bottom, as in a projectile.
export const hazardBox = thingBox;
export const hazardOf = (state, h) => getChar(state.fighters[h.owner].charId).moves[h.move].hazard;

// `at`: where; in front of him, if nothing is said.
export function spawnHazard(state, owner, moveId, at = null) {
  const f = state.fighters[owner], z = getChar(f.charId).moves[moveId].hazard;
  const mine = state.hazards.filter((h) => h.owner === owner && h.move === moveId);
  if (mine.length >= z.max) state.hazards.splice(state.hazards.indexOf(mine[0]), 1); // the oldest goes
  const x = Math.max(STAGE.WALL_L, Math.min(STAGE.WALL_R, at ?? f.x + f.facing * z.x));
  state.hazards.push({ owner, move: moveId, x, y: z.y, w: z.w, h: z.h, life: z.life });
}

// One with no `damage` does not strike: it is there, and does something to the other one.
export const strikesNow = (state, h) => !!hazardOf(state, h).damage;
const theirs = (state, f, what) => state.hazards.filter((h) => h.owner !== f.idx && hazardOf(state, h)[what]);
// `pulls`: so many units a tick toward the middle of it, and never past it, wherever he is; before the walls and the bodies have their say.
export function pull(state) {
  for (const f of state.fighters) if (!isGone(f) && f.action !== 'held' && f.action !== 'risorge') for (const h of theirs(state, f, 'pulls')) { const { pulls } = hazardOf(state, h); f.x += Math.max(-pulls, Math.min(pulls, h.x - f.x)); }
}

// `slows`: how fast he walks with his feet in it, in per cent; the slowest of those he is in.
export const paceAt = (state, f) => Math.min(100, ...theirs(state, f, 'slows').filter((h) => Math.abs(h.x - f.x) <= h.w / 2).map((h) => hazardOf(state, h).slows));

// Every hazard gets older and the old ones go; then the ones left on this tick appear.
export function updateHazards(state) {
  for (const h of state.hazards) h.life -= 1;
  state.hazards = state.hazards.filter((h) => h.life > 0);
  for (const f of state.fighters) {
    const m = attackOf(f);
    if (m?.hazard && !m.projectile && f.actionTick === m.startup) spawnHazard(state, f.idx, f.moveId); // of a move that throws, it is left where that comes down
  }
}
