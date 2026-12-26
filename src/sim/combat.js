import { getChar } from '../data/roster.js';
import { RULES } from './constants.js';
import { worldBox, hurtbox, overlap } from './boxes.js';
import { attackOf, getMove, movePhase, inActive, isFallen, isInvulnerable, ignoresProjectiles, spendPair } from './moves.js';
import { formOf, isHeavy, projectileBox } from './projectiles.js';
import { hazardBox, hazardOf, strikesNow } from './hazards.js';
import { bodyBox, dropBody, isStriking } from './bodies.js';
import { dropDoubles, strikeDoubles } from './doubles.js';
import { dealsOf, endByBlow, setStatus } from './status.js';
import { become } from './state.js';
import { backBit, isActionable, letGo, opponentOf, takenOf } from './fighter.js';
import { callCarisma } from './carismi/index.js';

const gainMeter = (f, n) => { f.meter = Math.min(RULES.METER_MAX, f.meter + n); };

// What a blow takes off, wherever it is asked for: less the more hits the combo already has, more or less with what he who strikes carries and with his Carisma. One rounding, at the end.
export function damageOf(att, { damage }, hitsBefore) {
  const { SCALING } = RULES;
  return Math.floor((damage * SCALING[Math.min(hitsBefore, SCALING.length - 1)] * dealsOf(att) * (callCarisma(null, att, 'deals') ?? 100)) / 1000000);
}

// mid is blocked standing or crouching, high only standing, low only crouching.
export function guardHolds(guard, crouching) {
  if (guard === 'high') return !crouching;
  if (guard === 'low') return crouching;
  return true;
}

// On the ground, free to act or already in blockstun, holding away from the opponent.
export function isGuarding(state, f) {
  if (f.y !== 0) return false;
  if (!isActionable(f) && f.action !== 'blockstun') return false;
  return (f.held & backBit(state, f)) !== 0;
}

// A grab takes who guards, not who is in the air, who is reeling or has just been: it never goes on from another blow. The throw takes who has just guarded: he can get free of it.
const slipsGrab = (f, { kind }) => (f.safe > 0 && !(f.guarded && kind === 'throw')) || f.y > 0 || f.action === 'hitstun' || f.action === 'blockstun';

// The contact point: the middle of the overlap (for the sparks).
function contact(a, b) {
  return {
    x: Math.floor((Math.max(a.l, b.l) + Math.min(a.r, b.r)) / 2),
    y: Math.floor((Math.max(a.b, b.b) + Math.min(a.t, b.t)) / 2),
  };
}

// The active ticks of an `erase` move take the opponent's projectiles out of the air, before they can hit; not a heavy one.
function eraseProjectiles(state) {
  for (const f of state.fighters) {
    if (!inActive(f, 'erase')) continue;
    const box = worldBox(f, getMove(f).hitbox);
    state.projectiles = state.projectiles.filter((p) => p.owner === f.idx || isHeavy(state, p) || !overlap(box, projectileBox(p)));
  }
}

// A cloud (`thin`) is gone as soon as a blow of the other one touches it, that of a second body too, or what he throws; all of them go on.
function clearClouds(state) {
  const cleared = (h, f, box) => hazardOf(state, h).thin && ((inActive(f, 'hitbox') && overlap(worldBox(f, getMove(f).hitbox), box)) || state.projectiles.some((p) => p.owner === f.idx && overlap(projectileBox(p), box)) || state.bodies.some((b) => b.owner === f.idx && isStriking(state, b) && overlap(bodyBox(state, b), box)));
  state.hazards = state.hazards.filter((h) => !cleared(h, state.fighters[1 - h.owner], hazardBox(h)) || !state.events.push({ type: 'cleared', hazard: h }));
}

// Everything that connects on this tick, collected before any is applied, so two fighters
// that hit each other on the same tick both get hit. Strikes first,
// then projectiles, then what lies on the floor, then the second bodies (all of these are removed on contact).
function collectHits(state) {
  eraseProjectiles(state);
  clearClouds(state);
  const hits = [];
  for (const att of state.fighters) {
    if (att.action !== 'attack' || att.moveConnect !== null) continue;
    const move = getMove(att);
    if (!move || !move.hitbox || movePhase(att, move) !== 'active') continue;
    const def = state.fighters[1 - att.idx], box = worldBox(att, move.hitbox);
    strikeDoubles(state, def, box); // and it goes on
    if (isInvulnerable(def) || (move.grab && slipsGrab(def, move))) continue;
    const hb = hurtbox(def, getChar(def.charId));
    if (hb && overlap(box, hb)) {
      hits.push({ att, def, data: move, moveId: att.moveId, ...contact(box, hb) });
    }
  }
  // the ones of `list` that touch the opponent of their owner; `kind` is where their numbers are in the move
  const touching = (list, kind, boxOf, passes) => list.filter((p) => {
    const att = state.fighters[p.owner], def = state.fighters[1 - p.owner];
    const hb = isInvulnerable(def) || passes(def, p) ? null : hurtbox(def, getChar(def.charId)), box = boxOf(p);
    if (!hb || !overlap(box, hb)) return false;
    const owning = getChar(att.charId).moves[p.move], { hitbox, ...data } = kind === 'projectile' ? formOf(owning, p.form) : owning[kind], old = (p.tick ?? data.life - p.life) > att.actionTick; // older than the move he does now. The box of a second body is not his: no wall pushes him back for it
    hits.push({ att, def, data: { ...data, guard: owning.guard, super: owning.kind === 'super', thrown: kind === 'projectile', old }, moveId: p.move, from: data.from === 'behind' ? p : att, ...contact(box, hb) });
    return true;
  });
  const flown = touching(state.projectiles, 'projectile', projectileBox, ignoresProjectiles);
  if (flown.length) state.projectiles = state.projectiles.filter((p) => !flown.includes(p));
  state.projectiles = state.projectiles.filter((p) => { const def = state.fighters[1 - p.owner]; return ignoresProjectiles(def) || !strikeDoubles(state, def, projectileBox(p)) || isHeavy(state, p); });
  const sprung = touching(state.hazards.filter((h) => strikesNow(state, h)), 'hazard', hazardBox, (def, h) => def.safe > 0 && hazardOf(state, h).unblockable);
  if (sprung.length) state.hazards = state.hazards.filter((h) => !sprung.includes(h));
  const out = state.bodies.filter((b) => isStriking(state, b)); for (const b of out) strikeDoubles(state, state.fighters[1 - b.owner], bodyBox(state, b)); // and it goes on
  const struck = touching(out, 'helper', (b) => bodyBox(state, b), () => false);
  if (struck.length) state.bodies = state.bodies.filter((b) => !struck.includes(b));
  for (const h of hits) h.blocked = !h.data.unblockable && !h.data.grab && isGuarding(state, h.def) && guardHolds(h.data.guard, h.def.crouching);
  return hits;
}

// A move with `armor: n` goes on through its first n hits, up to the end of its active ticks. A grab and a super
// break it, and so does the hit that would take the last health.
function armorHolds(att, def, data) {
  const own = attackOf(def);
  return !!own && !!own.armor && def.armorUsed < own.armor && movePhase(def, own) !== 'recovery'
    && !data.grab && data.kind !== 'super' && !data.super && def.hp > damageOf(att, data, 0);
}

const connect = (att, { old }, moveId, how) => { if (att.moveId === moveId && !old) att.moveConnect = how; };

// The side to which a blow pushes, `from` him who strikes, or from the second body that strikes for him if it has come out behind the other one: one that comes out before him pushes as he does. Its event says it (`dir`), and how hard it was (`force`): its hitstop, from 4 (a jab) to 20 (the coils).
const away = (from, def) => Math.sign(def.x - from.x) || from.facing;

// The hit costs health, `damage` of it, and poisons if it does: who takes it does not flinch.
function absorb(state, att, def, data, damage, x, y, moveId, from) {
  def.hp -= damage; def.shock += damage;
  gainMeter(att, damage); gainMeter(def, Math.floor(damage * RULES.METER_TAKEN_PCT / 100));
  if (data.status) setStatus(def, data.status);
  connect(att, data, moveId, 'hit');
  state.hitstop = Math.max(state.hitstop, data.hitstop);
  state.events.push({
    type: 'hit', attacker: att.idx, defender: def.idx, move: moveId, damage, blocked: false, combo: 0, armored: true, force: data.hitstop, dir: away(from, def), x, y,
  });
}

// `data` is a move, or the own numbers of a projectile or a hazard: damage, chip, hitstun / knockdown,
// blockstun, hitstop, push.
export function applyHit(state, att, def, data, blocked, x, y, moveId, from = att) {
  if (!blocked) {
    const damage = damageOf(att, data, 0), share = data.thrown && !data.super && def.hp > damage && callCarisma(state, def, 'shrugs'); // of what is thrown at him some Carisma lets so much through, per cent
    if (share) return absorb(state, att, def, data, Math.floor((damage * share) / 100), x, y, moveId, from);
    if (armorHolds(att, def, data)) { def.armorUsed += 1; return absorb(state, att, def, data, damage, x, y, moveId, from); }
  }
  if (!blocked && def.action === 'attack' && def.armorUsed > 0) state.events.push({ type: 'armorBreak', idx: def.idx });
  const dir = away(from, def);
  let damage;
  def.struck = data.hitbox !== undefined;
  if (blocked) {
    const cost = { chip: data.chip, push: data.push };
    callCarisma(state, def, 'onBlock', cost); // a Carisma may change what a guard costs
    damage = cost.chip;
    def.hp = Math.max(1, def.hp - damage); // chip damage is never lethal
    become(def, 'blockstun', { stun: data.blockstun, vx: dir * cost.push, crouching: def.crouching });
    gainMeter(att, RULES.METER_BLOCK); gainMeter(def, RULES.METER_BLOCK);
    connect(att, data, moveId, 'block');
  } else {
    dropDoubles(state, def.idx); dropBody(state, def.idx);
    damage = damageOf(att, data, def.comboHits);
    // a move id that already hit in this combo knocks down, so no combo can loop
    const repeat = def.comboMoves.includes(moveId);
    def.comboMoves.push(moveId);
    def.hp = Math.max(0, def.hp - damage); def.shock += damage;
    // for the combo breaker: how and where this hit came, and no press carried over from before it
    def.hitHeight = data.height || 'high'; def.hitKind = data.kind || null;
    def.buf.heavy = 0; def.buf.lowHeavy = 0;
    if (data.knockdown || repeat || def.y > 0 || def.hp === 0) {
      // a knockdown move, the last blow, or any hit on an airborne fighter: thrown in a short arc
      const { vx, vy } = (data.knockdown && data.launch) || { vx: RULES.KD_VX, vy: RULES.KD_VY };
      become(def, 'knockdown', { vy, vx: dir * vx });
    } else {
      become(def, 'hitstun', { stun: data.hitstun, vx: dir * data.push });
    }
    def.comboHits += 1;
    if (data.status) setStatus(def, data.status);
    gainMeter(att, damage); gainMeter(def, Math.floor(damage * RULES.METER_TAKEN_PCT / 100));
    connect(att, data, moveId, 'hit');
  }
  state.hitstop = Math.max(state.hitstop, data.hitstop);
  state.events.push({
    type: 'hit', attacker: att.idx, defender: def.idx, move: moveId,
    damage, blocked, combo: def.comboHits, force: data.hitstop, dir, x, y,
  });
}

// Taken: for a while nothing happens to either (updateHold in fighter.js).
function take(state, att, def) {
  dropDoubles(state, def.idx); dropBody(state, def.idx);
  Object.assign(att, { action: 'held', actionTick: 0, vx: 0 }); // with his move, which is the throw
  become(def, 'held', { vx: 0 });
  spendPair(def, 'throw'); state.events.push({ type: 'held', idx: def.idx });
}
// He did not get free: the blow, and the one who threw him goes on from the end of his move.
function throwHim(state, def) {
  const att = opponentOf(state, def), move = getMove(att);
  Object.assign(att, { action: 'attack', actionTick: move.startup + move.active });
  applyHit(state, att, def, move, false, Math.floor((att.x + def.x) / 2), 120, att.moveId);
}

export function resolveCombat(state) {
  const taken = takenOf(state); if (taken && taken.actionTick >= RULES.HOLD_TICKS) throwHim(state, taken);
  const all = collectHits(state), throws = all.filter((h) => h.data.kind === 'throw');
  if (throws.length === 2) letGo(state); // each has taken the other
  else if (throws.length && !all.some((h) => h.def === throws[0].att)) take(state, throws[0].att, throws[0].def); // a blow that lands on this very tick is quicker than his hands
  for (const h of all) {
    if (h.data.kind === 'throw' || h.def.action === 'held') continue;
    // whoever a blow of this very tick has thrown is out of reach of the others
    if (!isFallen(h.def)) applyHit(state, h.att, h.def, h.data, h.blocked, h.x, h.y, h.moveId, h.from);
  }
  if (!state.fighters.some((f) => attackOf(f)?.kind === 'super')) state.freeze = 0; // the super of this very tick has ended, and its flash with it
  if (state.events.some((e) => e.type === 'hit' && !e.blocked)) state.fighters.forEach(endByBlow); // of one, on the other: it is both of them
  // Whom a blow has struck is told to his Carisma when every blow of this tick is dealt, that of a throw too, so that it does not matter who is player 1. What armor has taken is none.
  for (const { type, defender, damage, blocked, armored } of [...state.events]) if (type === 'hit' && !armored) callCarisma(state, state.fighters[defender], 'onStruck', damage, blocked);
}
