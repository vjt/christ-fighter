import { getChar } from '../data/roster.js';
import { STAGE } from './constants.js';
import { hurtbox, overlap, thingBox } from './boxes.js';
import { attackOf } from './moves.js';
import { callCarisma } from './carismi/index.js';
import { hazardBox, hazardOf, spawnHazard } from './hazards.js';

// A projectile is {owner, move, x, y, vx, vy, g, w, h, life}: x is the box centre, y its bottom, g what vy loses
// on each tick. `form`, if it has one: which of the `forms` of its move it is; `back`: it is on its way home.
export const projectileBox = thingBox;

// The numbers of the projectile of a move: those of the form it has, over the plain ones.
export const formOf = ({ projectile: { forms, ...plain } }, form) => (form ? { ...plain, ...forms[form] } : plain);
// A `heavy` one goes on through all that stops the others: only another heavy one stops it.
export const isHeavy = (state, { owner, move }) => !!getChar(state.fighters[owner].charId).moves[move].projectile.heavy;

// In which form it leaves, the Carisma of who throws says. `own`: the numbers that this one of several has of its own.
export function spawnProjectile(state, owner, moveId, own = {}) {
  const f = state.fighters[owner], m = getChar(f.charId).moves[moveId], form = callCarisma(state, f, 'formOf', m), p = { ...formOf(m, form), ...own };
  state.projectiles.push({
    owner, move: moveId,
    x: f.x + f.facing * p.x, y: p.y, vx: p.vx * f.facing, vy: p.vy || 0, g: p.g || 0,
    w: p.w, h: p.h, life: p.life, ...(form && { form }),
  });
}

// Whether it goes on, by what its numbers say of its way. `returns`: at that age it turns to where he who threw it is by then, and is gone when it gets to him or has passed him.
// `lands`: where it comes down it leaves the `hazard` of the same move, as long as the round is on.
function goesOn(state, p) {
  const own = state.fighters[p.owner], char = getChar(own.charId), { life, returns, lands } = char.moves[p.move].projectile;
  if (lands && p.y < 0) { if (state.phase === 'fight') spawnHazard(state, p.owner, p.move, p.x); return false; }
  if (p.back) { const at = hurtbox(own, char); return !(at && overlap(projectileBox(p), at)) && (own.x - p.x) * p.vx > 0; }
  if (returns && life - p.life >= returns) { p.back = true; p.vx = Math.abs(p.vx) * (Math.sign(own.x - p.x) || -Math.sign(p.vx)); }
  return true;
}

// Step 11: move, expire (in the floor too), destroy each other; then the ones thrown on this tick appear (so
// they start moving on the next tick).
export function updateProjectiles(state) {
  for (const p of state.projectiles) { p.x += p.vx; p.y += p.vy; p.vy -= p.g; p.life -= 1; }
  state.projectiles = state.projectiles.filter((p) => goesOn(state, p) && p.life > 0 && p.x >= 0 && p.x <= STAGE.W && p.y >= 0);
  const holes = state.hazards.filter((h) => hazardOf(state, h).eats); // what the other one throws into them is gone, if it is not heavy
  if (holes.length) state.projectiles = state.projectiles.filter((p) => isHeavy(state, p) || !holes.some((h) => h.owner !== p.owner && overlap(projectileBox(p), hazardBox(h))));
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
    const m = attackOf(f); if (!m?.projectile) continue;
    const { at, ...own } = (m.projectile.shots ?? [{ at: 0 }]).find((shot) => f.actionTick === m.startup + shot.at) ?? {}; // `shots`: one move throws several, each so many ticks after the first can
    if (at !== undefined) { spawnProjectile(state, f.idx, f.moveId, own); state.events.push({ type: 'launch', idx: f.idx, move: f.moveId }); }
  }
}
