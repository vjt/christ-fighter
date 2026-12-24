import { STAGE } from './constants.js';
import { getChar } from '../data/roster.js';
import { attackOf, inActive, isFallen, isGone, movePhase } from './moves.js';

// A box is {x, y, w, h} in fighter-local units: x is the offset of the box centre toward
// the facing, y the height of the box bottom above the feet.
export function worldBox(f, box) {
  const c = f.x + f.facing * box.x;
  const l = c - box.w / 2;
  const b = f.y + box.y;
  return { l, r: l + box.w, b, t: b + box.h };
}

// Where a fighter can be hit. A move may make him low, or thin, or lean out of his place: its own `hurtbox` counts
// until its recovery, from the tick `from` if it has one.
export function hurtbox(f, char) {
  if (isFallen(f) || isGone(f) || f.action === 'held') return null; // nothing else touches the two of a throw
  const m = attackOf(f);
  if (m && m.hurtbox && f.actionTick >= (m.hurtbox.from || 0) && movePhase(f, m) !== 'recovery') return worldBox(f, m.hurtbox);
  const s = char.stats;
  return worldBox(f, { x: 0, y: 0, w: s.w, h: f.crouching ? s.crouchH : s.h });
}

// Of what is thrown and of what lies on the floor: x is the middle of it, y its bottom.
export const thingBox = (p) => ({ l: p.x - p.w / 2, r: p.x + p.w / 2, b: p.y, t: p.y + p.h });

export function overlap(a, b) {
  return a.l < b.r && b.l < a.r && a.b < b.t && b.b < a.t;
}

export function clampToWalls(f) {
  if (f.x < STAGE.WALL_L) f.x = STAGE.WALL_L;
  if (f.x > STAGE.WALL_R) f.x = STAGE.WALL_R;
}

// Nobody goes farther than STAGE.APART from the other. `from`: where the two were when the step began. What is too much is taken back only from who
// moved away, half each if both did; who comes closer or stands still is never dragged. It is no wall: it changes the place and nothing else.
export function keepWithin(state, from) {
  const l = state.fighters[1].x < state.fighters[0].x ? 1 : 0, r = 1 - l;
  const a = state.fighters[l], b = state.fighters[r], extra = b.x - a.x - STAGE.APART;
  if (extra <= 0) return;
  const awayA = Math.max(0, from[l] - a.x), awayB = Math.max(0, b.x - from[r]), half = Math.floor((extra + 1) / 2);
  a.x += Math.min(awayA, Math.max(half, extra - awayB));
  b.x -= Math.min(awayB, Math.max(half, extra - awayA));
}

// Pushbox separation, as far for the one as for the other; acts only when both fighters are on the ground, and not while one goes through the other, or is not there.
export function separate(state) {
  const [p, q] = state.fighters;
  if (p.y || q.y || [p, q].some((f) => inActive(f, 'through') || isGone(f))) return;
  const [a, b] = q.x < p.x || (q.x === p.x && state.left === 1) ? [q, p] : [p, q]; // on the very same spot, each on the side he came from
  const min = (getChar(a.charId).stats.w + getChar(b.charId).stats.w) / 2;
  const o = min - (b.x - a.x);
  if (o > 0) {
    const half = -Math.floor(-o / 2); a.x -= half; b.x += half; // up to a whole unit
    clampToWalls(a); clampToWalls(b);
    if (b.x - a.x < min) { if (a.x === STAGE.WALL_L) b.x = a.x + min; else a.x = b.x - min; }
  }
}
