import { getChar } from '../data/roster.js';
import { STAGE } from './constants.js';
import { overlap } from './boxes.js';
import { getMove } from './moves.js';

// A projectile is {owner, move, x, y, vx, vy, g, w, h, life}: x is the box centre, y its bottom, g what vy loses
// on each tick.
export const projectileBox = (p) => ({ l: p.x - p.w / 2, r: p.x + p.w / 2, b: p.y, t: p.y + p.h });

export function spawnProjectile(state, owner, moveId) {
  const f = state.fighters[owner];
  const p = getChar(f.charId).moves[moveId].projectile;
  state.projectiles.push({
    owner, move: moveId,
    x: f.x + f.facing * p.x, y: p.y, vx: p.vx * f.facing, vy: p.vy || 0, g: p.g || 0,
    w: p.w, h: p.h, life: p.life,
  });
}

// Step 11: move, expire (in the floor too), destroy each other; then the ones thrown on this tick appear (so
// they start moving on the next tick).
export function updateProjectiles(state) {
  for (const p of state.projectiles) { p.x += p.vx; p.y += p.vy; p.vy -= p.g; p.life -= 1; }
  state.projectiles = state.projectiles.filter((p) => p.life > 0 && p.x >= 0 && p.x <= STAGE.W && p.y >= 0);
  const dead = new Set();
  const list = state.projectiles;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      if (list[i].owner !== list[j].owner && overlap(projectileBox(list[i]), projectileBox(list[j]))) {
        dead.add(list[i]); dead.add(list[j]);
      }
    }
  }
  if (dead.size) state.projectiles = list.filter((p) => !dead.has(p));
  for (const f of state.fighters) {
    const m = f.action === 'attack' ? getMove(f) : null;
    if (m && m.projectile && f.actionTick === m.startup) { spawnProjectile(state, f.idx, f.moveId); state.events.push({ type: 'launch', idx: f.idx, move: f.moveId }); }
  }
}
