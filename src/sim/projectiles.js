import { getChar } from '../data/roster.js';
import { STAGE } from './constants.js';
import { overlap } from './boxes.js';
import { attackOf } from './moves.js';
import { callCarisma } from './carismi/index.js';

// A projectile is {owner, move, x, y, vx, vy, g, w, h, life}: x is the box centre, y its bottom, g what vy loses
// on each tick. `form`, if it has one: which of the `forms` of its move it is.
export const projectileBox = (p) => ({ l: p.x - p.w / 2, r: p.x + p.w / 2, b: p.y, t: p.y + p.h });

// The numbers of the projectile of a move: those of the form it has, over the plain ones.
export const formOf = ({ projectile: { forms, ...plain } }, form) => (form ? { ...plain, ...forms[form] } : plain);
// A `heavy` one goes on through all that stops the others: only another heavy one stops it.
export const isHeavy = (state, { owner, move }) => !!getChar(state.fighters[owner].charId).moves[move].projectile.heavy;

// In which form it leaves, the Carisma of who throws says.
export function spawnProjectile(state, owner, moveId) {
  const f = state.fighters[owner], m = getChar(f.charId).moves[moveId], form = callCarisma(state, f, 'formOf', m), p = formOf(m, form);
  state.projectiles.push({
    owner, move: moveId,
    x: f.x + f.facing * p.x, y: p.y, vx: p.vx * f.facing, vy: p.vy || 0, g: p.g || 0,
    w: p.w, h: p.h, life: p.life, ...(form && { form }),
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
        const [a, b] = [isHeavy(state, list[i]), isHeavy(state, list[j])];
        if (!a || b) dead.add(list[i]);
        if (!b || a) dead.add(list[j]);
      }
    }
  }
  if (dead.size) state.projectiles = list.filter((p) => !dead.has(p));
  for (const f of state.fighters) {
    const m = attackOf(f);
    if (m?.projectile && f.actionTick === m.startup) { spawnProjectile(state, f.idx, f.moveId); state.events.push({ type: 'launch', idx: f.idx, move: f.moveId }); }
  }
}
