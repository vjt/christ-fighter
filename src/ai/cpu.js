import { getChar, ROSTER } from '../data/roster.js';
import { IN, RULES, STAGE } from '../sim/constants.js';
import { chance, randInt } from '../sim/rng.js';
import { attackOf, getMove, hasLiveProjectile, isAway, isFallen, isGone, isOutOfReach, movePhase, strikes } from '../sim/moves.js';
import { forwardBit, backBit, isActionable, opponentOf } from '../sim/fighter.js';
import { hazardOf, strikesNow } from '../sim/hazards.js';
import { bodyOf, helperOf } from '../sim/bodies.js';
import { doublesOf, doubleX } from '../sim/doubles.js';
import { callCarisma } from '../sim/carismi/index.js';
import { AI_DEFAULT, CPU_LEVELS } from './levels.js';

const STEP_BACK = 60, STILL_RANGE = 220, PROJ_RANGE = 250, TRAP_RANGE = 45, CALM_RANGE = 350;

const PLANS = Object.fromEntries(Object.values(ROSTER).map((c) => [c.id, { ...AI_DEFAULT, ...c.ai }]));
// `stays` and `throws` of a fighter may be a list, one for each level, from the easiest to the hardest: he who is far and throws often is hard for who does not know yet how to get near.
const RANKS = new Map(Object.values(CPU_LEVELS).map((level, i) => [level, i])), forLevel = (x, level) => (Array.isArray(x) ? x[RANKS.get(level)] : x);

// L, H: the quick punch and the strong one; K, KH: the kicks; cU: the rising blow; n, f, u, b: the four specials.
export function press(state, f, token) {
  const bits = { L: IN.LIGHT, H: IN.HEAVY, K: IN.LOW_LIGHT, KH: IN.LOW_HEAVY, cU: IN.DOWN | IN.HEAVY, n: IN.SPECIAL, f: IN.SPECIAL | forwardBit(f), u: IN.SPECIAL | IN.UP, b: IN.SPECIAL | backBit(state, f) }[token];
  if (!bits) throw new Error(`unknown token: ${token}`);
  return bits;
}

// One of a list. A list of one is no choice, so it takes no roll.
export const pick = (state, list) => (list.length === 1 ? list[0] : list[randInt(state, list.length)]);

// A special that is not in his hands, or would throw a second projectile, or lay a trap or call a second body or his doubles while the last ones are still there.
function isOut(state, f, token) {
  const { commands: { special }, moves } = getChar(f.charId), id = special[token] || special.n;
  return isAway(state, f, id) || (!!moves[id].helper && !!bodyOf(state, f.idx)) || (!!moves[id].projectile && hasLiveProjectile(state, f.idx))
    || (!!moves[id].doubles && doublesOf(state, f.idx).length > 0)
    || (!!moves[id].hazard && state.hazards.some((h) => h.owner === f.idx && h.move === id));
}

// The next trap of the other fighter ahead of `f`, or null: is it a cloud (`thin`), `near`: where his quick punch gets to it, or for a nail where he jumps it, and `at`: how far he may walk before it has him.
function trapAhead(state, f) {
  const { stats: { w }, moves, commands: { stand } } = getChar(f.charId), { hitbox } = moves[stand.light], away = (h) => (h.x - f.x) * f.facing;
  const [next] = state.hazards.filter((h) => h.owner !== f.idx && away(h) > 0 && strikesNow(state, h)).sort((a, b) => away(a) - away(b)); if (!next) return null;
  const { thin } = hazardOf(state, next);
  return { thin, at: away(next) - (next.w + w) / 2, near: away(next) < next.w / 2 + (thin ? hitbox.x + hitbox.w / 2 : w / 2 + TRAP_RANGE) };
}

// A second body of `o` that has still to strike, as threatOf gives it, or null: one that runs, when it comes at `f`, is as what is thrown along the floor (`runs`: but what goes through a projectile does not go through it); one that stands is seen where it gets to him (`stands`, of one that has come out behind him: where, how near to that he has to be for it, and in how many ticks it strikes).
function bodyAt(state, f, o) {
  const b = bodyOf(state, o.idx); if (!b) return null;
  const { startup, active, vx, from, hitbox: { x, y, w, h } } = helperOf(state, b), at = b.x + b.facing * x; if (b.tick >= startup + active) return null;
  const seen = { key: `body@${b.move}`, at: b.tick, low: getChar(o.charId).moves[b.move].guard === 'low' };
  if (!vx) return inReach(Math.abs(at - f.x), f, { x: 0, w }) ? { ...seen, stands: from === 'behind' && { x: at, near: (w + getChar(f.charId).stats.w) / 2, ticks: startup - b.tick } } : null;
  return Math.abs(at - f.x) <= PROJ_RANGE && Math.sign(f.x - at) === b.facing ? { ...seen, proj: { x: at, y, w, h, vx: b.facing * vx, vy: 0, g: 0, life: startup + active - b.tick, move: b.move, runs: true } } : null;
}

// How late he does what he has chosen to do about what he sees.
const lateOf = (level) => Math.floor(level.thinkEvery / 4);
// From how far this move of `o` gets to `f`: with the way that `o` goes in it, and what `f` may still walk at him, on this tick and until his guard is up.
function dangerOf(o, m, f, level) {
  const { w, walkF } = getChar(f.charId).stats, { hitbox, advance = 0, lunge = 0, startup, active } = m;
  return hitbox.x + (hitbox.w + w) / 2 + advance * active + lunge * startup + (m.air ? Math.abs(o.vx) * (startup + active) : 0) + walkF * (1 + lateOf(level));
}

// What the opponent is doing that asks for an answer: a strike (its attack is on, not yet over) or a projectile
// coming toward us, seen from when he winds up to throw it. Returns { key, at, low, jump, thrown, great, proj } or null (`jump`: no guard stops it; `great`: a super; `proj`: it is in the air, or it runs). It is the same threat as long as `key` is the same
// and `at`, the tick of the attack, does not go back: in the flash of a super and in a hitstop it stands still.
// The throw is none: it is on him in five ticks, before anybody could see it and jump, and no guard is good against it. What he can do is to get free (`techPct`).
// Who gets up on a trap, or in reach of a grab, does not wait for more.
function threatOf(state, f, o, level) {
  const dist = Math.abs(o.x - f.x);
  if (o.action === 'attack' && !isOpen(o)) {
    const m = getMove(o), { projectile: p } = m;
    if (p && movePhase(o, m) === 'startup' && dist - p.x <= PROJ_RANGE) return { key: `proj@${o.moveId}`, at: o.actionTick, low: m.guard === 'low', thrown: true, great: m.kind === 'super' };
    const lays = !p && m.hazard?.damage && m.hazard; // of a move that throws, it is not at his feet
    if (m.kind !== 'throw' && (m.hitbox || lays) && (lays ? inReach(dist - TRAP_RANGE, f, lays) : dist < dangerOf(o, m, f, level))) {
      return { key: m.grab ? 'grab' : o.moveId, at: o.actionTick, low: m.guard === 'low', jump: m.grab || lays?.unblockable };
    }
  }
  for (const p of state.projectiles) {
    const toward = Math.sign(f.x - p.x);
    if (p.owner !== f.idx && Math.abs(p.x - f.x) <= PROJ_RANGE && Math.sign(p.vx) === toward) {
      const { kind, guard, startup, projectile: { life } } = getChar(state.fighters[p.owner].charId).moves[p.move];
      return { key: `proj@${p.move}`, at: startup + life - p.life, low: guard === 'low', thrown: true, great: kind === 'super', proj: p };
    }
  }
  const body = bodyAt(state, f, o); if (body) return body;
  if (f.action === 'getup') {
    const trap = state.hazards.find((h) => h.owner !== f.idx && strikesNow(state, h) && inReach(Math.abs(h.x - f.x), f, { x: 0, w: h.w }));
    if (trap) return { key: trap.move, at: 0, jump: hazardOf(state, trap).unblockable };
    if (isActionable(o) && Object.values(getChar(o.charId).moves).some((m) => m.grab && m.kind !== 'throw' && inReach(dist, f, m.hitbox))) return { key: 'grab', at: 0, jump: true };
  }
  return null;
}

// In how many ticks at the soonest `o`, who has thrown `p`, throws another: he has to be free, and this one gone. Not soon, if his Carisma keeps it away from him then.
function nextFrom(state, o, p) {
  const { only, startup } = getChar(o.charId).moves[p.move]; if (only && callCarisma(state, o, 'lacks', p.move)) return Infinity;
  const over = p.vx > 0 ? STAGE.W - p.x : p.x; let { y, vy, life } = p, t = 0;
  for (; t < life && y >= 0 && Math.abs(p.vx) * t <= over; t++) { y += vy; vy -= p.g; }
  return Math.max(t, spentFor(o)) + startup;
}

// What gets by the thing `th` that flies at him, if it is still in time: his own answer, when nothing can touch him in it or he is lower than it flies; and over what runs along the floor a jump. Or nothing, and he guards.
// Who looks further (`closesPct`) takes one that strikes nobody only if he is himself again before the next is thrown. After a super there is no next one: it has emptied the bar.
function answerTo(state, f, o, token, { proj: p, great }, low, level) {
  const { stats: { w, jumpSquat, jumpVy }, commands: { special }, moves } = getChar(f.charId), m = moves[special[token]], inTime = (ticks) => Math.abs(p.x - f.x) - (p.w + w) / 2 > Math.abs(p.vx) * ticks;
  if (m && ((m.projInvuln && !p.runs) || m.gone || m.hurtbox?.h <= p.y) && inTime(m.startup) && (!level.closesPct || great || strikes(m) || m.startup + m.active + m.recovery <= nextFrom(state, o, p))) return press(state, f, token);
  return low && inTime(jumpSquat + Math.floor((p.y + p.h) / jumpVy) + 2) ? IN.UP | forwardBit(f) : 0;
}

// Whether the thing `p` would be on him, who walks at it, before his guard is up, or is over him still. What flies higher than he stands is not.
function getsTo(p, f, level) {
  const { w, h, walkF } = getChar(f.charId).stats, ticks = 1 + lateOf(level), gap = Math.abs(p.x - f.x) - (p.w + w) / 2;
  return gap < (Math.sign(p.vx) === Math.sign(f.x - p.x) ? (Math.abs(p.vx) + walkF) * ticks : 0) && p.y + Math.min(0, p.vy) * ticks < h;
}

// What `o` winds up to throw, as it will be when it leaves his hands, and `left`: in how many ticks it does; `safe`: for how many no blow stops him, because of his armor or because nobody can touch him. Null: he throws nothing, or has thrown it.
function windsUp(o) {
  const m = attackOf(o), p = m?.projectile; if (!p || movePhase(o, m) !== 'startup') return null;
  return { ...p, x: o.x + o.facing * p.x, vx: o.facing * p.vx, vy: p.vy ?? 0, left: m.startup - o.actionTick, safe: m.armor ? Infinity : m.invuln ? m.invuln[1] - o.actionTick : 0 };
}

// Whether he who walks at the other one is out of the way of what `stands` there before it strikes.
const getsOut = ({ x, near, ticks }, f) => near - (f.x - x) * f.facing <= getChar(f.charId).stats.walkF * ticks;

// For how many ticks more he can do nothing: his move is over, but for the end of it.
function spentFor(o) {
  const m = attackOf(o); if (!m || movePhase(o, m) !== 'recovery') return 0;
  return m.rise ? (o.y === 0 ? o.stun : 0) : m.startup + (m.active || 0) + m.recovery - o.actionTick;
}

// Whom he goes at: the other one, or a double that he takes for him, until it is gone, or he has it behind him, or the true one has struck him: a double hurts nobody. One roll for each Moltiplicazione, when he sees it.
function believed(state, f, ai, level) {
  const o = opponentOf(state, f), all = doublesOf(state, o.idx);
  if (!all.length || state.events.some((e) => e.type === 'doubles' && e.idx === o.idx)) ai.fooled = null;
  if (all.length && ai.fooled === null) ai.fooled = chance(state, level.fooledPct) ? pick(state, all).dx : 0;
  if (ai.fooled && state.events.some((e) => e.type === 'hit' && e.attacker === o.idx && !e.blocked)) ai.fooled = 0;
  const d = ai.fooled && all.find(({ dx }) => dx === ai.fooled), x = d && doubleX(state, d);
  return d && (x - f.x) * f.facing > 0 ? { ...o, x } : o;
}

const THROW = IN.LIGHT | IN.LOW_LIGHT, GLORY = IN.HEAVY | IN.LOW_HEAVY;
const isStill = (f) => !!attackOf(f)?.still;
const isOpen = (f) => !!attackOf(f)?.open && movePhase(f, getMove(f)) === 'recovery'; // he has come up from the chimney, or his Raffica is over: he can do nothing for long, and everybody knows it
// Who seems to guard, for whoever looks at him: he walks back, he crouches (with his stick away from us or not, it is the same to see), or he has guarded a blow
// and nothing of it is left when the hands get to him: before that no grab takes him.
const SHUT = new Set(['walkB', 'crouch']);
const guards = (o, { startup, active }) => o.y === 0 && (o.action === 'blockstun' ? o.stun < startup + active : SHUT.has(o.action) && (o.guarded || o.safe < startup + active));
const inReach = (dist, o, { x, w }) => dist < x + (w + getChar(o.charId).stats.w) / 2;

// Until when he gives room: from the end of a string of his (nobody has to breathe after a move that hits nobody), from when he is himself again after a blow from near, and from when the other one, who was on the floor, is up. It is for a player, who has to breathe: against another computer there is none, and what one fighter is worth against the other is measured on that.
function roomOf(state, f, o, ai, level) {
  if (state.config.cpu[o.idx]) return false;
  const { moves } = getChar(o.charId), busy = (f.action === 'attack' && strikes(getMove(f))) || f.action === 'held' || ((f.action === 'hitstun' || isFallen(f)) && f.comboMoves.some((id) => moves[id].hitbox)), over = ai.busy && !busy; if (!busy || ai.busy !== null) ai.busy = busy; // null: the blow was for a cloud
  if (over || isFallen(o)) ai.room = state.tick + level.room;
  if (over) ai.until = state.tick; // a reason to decide now
  return state.tick < ai.room;
}
// How far from `o` nothing of his that is on the ground gets to `f`.
export function reachOf(o, f) {
  const { moves, commands: { stand } } = getChar(o.charId);
  return Math.max(...Object.values(stand).map((id) => moves[id].hitbox).filter(Boolean).map(({ x, w }) => x + w / 2)) + getChar(f.charId).stats.w / 2;
}
const atWall = (f) => (f.facing === 1 ? f.x <= STAGE.WALL_L : f.x >= STAGE.WALL_R); // the one behind him

// Pure function of the state; the dice come from the generator inside it, so call it
// exactly once per tick. It decides every thinkEvery ticks and holds the choice between;
// a block is the exception: it reacts to an attack as it begins, after a reaction delay.
export function cpuInput(state, idx) {
  if (state.phase === 'finish') {
    // the winner taps exactly on each beat with probability finishPct, else lets it pass
    const fin = state.finish;
    const lvl = CPU_LEVELS[state.config.cpu[idx]] || CPU_LEVELS.parroco;
    if (fin.winner === idx && state.phaseTicks + 1 === RULES.FINISH_BEATS[fin.beat]) { // the step increments it first
      return chance(state, lvl.finishPct) ? IN.LIGHT : 0;
    }
    return 0;
  }
  if (state.phase !== 'fight') return 0;
  const f = state.fighters[idx];
  const level = CPU_LEVELS[state.config.cpu[idx]] || CPU_LEVELS.parroco;
  if (!f.ai) f.ai = { until: 0, hold: 0, seen: null, seenAt: 0, blockFrom: 0, blockUntil: 0, blockHold: 0, answers: false, goes: false, landed: false, flurry: false, fooled: null, caught: false, takes: null, room: 0, busy: false };
  const ai = f.ai, plan = PLANS[f.charId];
  const o = believed(state, f, ai, level);
  const dist = Math.abs(o.x - f.x);

  // 0. taken by a throw: one roll, and out with the same two buttons
  if (f.action === 'held') return !f.moveId && f.actionTick === 0 && chance(state, level.techPct) ? THROW : 0;

  // dizzy: whatever he presses wakes him sooner
  if (f.action === 'dizzy') return chance(state, level.wakePct) ? IN.LIGHT : 0;

  // 1. blocking: roll once for each new threat, start after the reaction delay, keep it up until
  // the threat is over plus 4 ticks. What no guard stops is jumped, over the other one. What gets by a projectile is
  // pressed once, as soon as he is free to: until then he guards
  const coming = threatOf(state, f, o, level), sinks = plan.vsProjectile === 'go' && !coming?.great && !coming?.proj?.runs, th = coming?.thrown && sinks && !level.closesPct ? null : coming;
  if (th) {
    const isNew = ai.seen !== th.key || th.at < ai.seenAt;
    ai.seenAt = th.at;
    if (isNew) {
      ai.seen = th.key; ai.caught = !chance(state, level.blockPct); ai.answers = !ai.caught && !!(th.thrown || th.proj);
      ai.goes = (ai.answers ? (sinks || !th.low) : !ai.caught && !!th.stands) && level.closesPct > 0 && chance(state, level.closesPct);
      if (!ai.caught) {
        ai.blockFrom = state.tick + lateOf(level);
        ai.blockHold = th.jump ? IN.UP | forwardBit(f) : backBit(state, f) | (th.low || ai.goes ? IN.DOWN : 0);
        ai.blockUntil = ai.blockFrom + 4;
      }
    }
    if (ai.blockUntil > 0) ai.blockUntil = Math.max(ai.blockUntil, state.tick + 5);
  } else if (ai.seen !== null && state.tick >= ai.blockUntil) {
    ai.seen = null;
  }
  // dizzy, standing still for his Trasfigurazione, or open, he is there to be taken: straight to him, nobody steps back, and there is no room for him
  const easy = o.action === 'dizzy' || isStill(o) || isOpen(o), gives = roomOf(state, f, o, ai, level) && !easy;
  // the other one can do nothing for some ticks more, the quick punch would still be in time, nothing flies or runs between them, and nothing lies on the way that he has to go for it: who is free, and is not giving room, drops his guard, once for each move as often as his level says, and goes and gives it to him
  const left = spentFor(o), { moves, commands: { stand }, stats: { walkF } } = getChar(f.charId), jab = moves[stand.light], spare = left - jab.startup - 2, trap = trapAhead(state, f), way = dist - jab.hitbox.x - (jab.hitbox.w + getChar(o.charId).stats.w) / 2;
  if (!left) ai.takes = null;
  else if (isActionable(f) && !gives && !(trap?.at <= Math.max(0, way)) && !state.projectiles.some((p) => p.owner === o.idx) && !bodyOf(state, o.idx) && spare >= 0 && way < walkF * spare) {
    ai.takes ??= chance(state, level.punishPct);
    if (ai.takes) { ai.until = state.tick; ai.hold = 0; return way < 0 ? IN.LIGHT : forwardBit(f); }
  }
  if (ai.answers && th?.proj && state.tick >= ai.blockFrom && isActionable(f)) {
    const answer = answerTo(state, f, o, plan.vsProjectile, th, th.low && !gives, level); if (answer) { ai.answers = false; ai.blockUntil = 0; return answer; }
  }
  // who guards from the wind-up until the thing is gone goes back all that time, and the next one is thrown before he is where he was. Who goes at the thrower guards while it is on him, and low, for there he goes back no step; or he walks on, if it sinks into him: it does as long as he walks, and in no move or jump of his. Who walks away from a body that stands behind him guards too, if he would not be out of its way in time
  const warned = ai.blockUntil > state.tick, hands = windsUp(o), on = ai.goes && (th?.stands ? !getsOut(th.stands, f) : !sinks && (state.projectiles.some((p) => p.owner === o.idx && getsTo(p, f, level)) || (hands?.left <= 1 + lateOf(level) && getsTo(hands, f, level)))), nears = warned && ai.goes && !on && !gives;
  // His quick punch is for what is still in the hands of the other one, and only if it strikes before it leaves them: what is in the air gets to him in the middle of it. In his glory he goes too: a step ends it
  if (nears && (isActionable(f) || isStill(f)) && !trap?.near) { ai.until = state.tick; ai.hold = 0; return way < 0 && (th?.stands || (hands && jab.startup + 1 > hands.safe && jab.startup + 1 < hands.left)) ? IN.LIGHT : forwardBit(f); }
  if ((on || warned) && !nears && state.tick >= ai.blockFrom && (f.y === 0)) return ai.blockHold;
  if (!th && ai.blockUntil <= state.tick) ai.blockUntil = 0;

  // nobody to strike: he waits, and sees him come up as soon as he sees anything
  if (isGone(o)) { ai.until = state.tick + lateOf(level); ai.hold = 0; return 0; }

  // our attack connected: a reason to decide now, once for each hit. A string is known by heart, and whoever's blows
  // are short would lose his at the next decision. A blow that the armor of the other took is one too, though it begins no combo: the next one breaks it
  const landed = f.action === 'attack' && f.moveConnect === 'hit' && (o.comboHits >= 1 || (o.action === 'attack' && o.armorUsed > 0));
  if (landed && !ai.landed) ai.until = state.tick;
  ai.landed = landed;

  const back = backBit(state, f), goes = (bits) => { ai.hold = bits; return gives && th && ai.caught && bits === back ? 0 : bits; }; // who walks back guards: while he gives room, only if he has seen the blow coming, or he would guard them all

  const fwd = forwardBit(f);
  if (trap?.thin && trap.near && ai.hold === fwd) ai.until = state.tick; // he does not walk into a cloud
  if (state.tick < ai.until || state.tick < ai.blockFrom) return goes(ai.hold); // who has chosen to guard begins nothing before his guard is up
  ai.until = state.tick + level.thinkEvery;
  ai.hold = 0;

  // 2. anti-air: the opponent is in the air, coming toward us, close
  if (o.y > 0 && dist <= 180 && Math.sign(o.vx) === Math.sign(f.x - o.x) && chance(state, level.antiAirPct)) {
    return press(state, f, plan.antiAir);
  }
  // 3. a full FEDE bar in range
  if (!gives && f.meter >= RULES.METER_MAX && dist < plan.superWithin && !isOutOfReach(o) && chance(state, level.superPct)) return IN.SUPER;
  // 4. our attack connected: the next press of the route
  if (landed && chance(state, level.chainPct)) {
    const { chain, height } = getMove(f), own = plan.flurry && chain && (height === 'low' ? 'K' : 'L') === plan.flurry;
    if (o.comboHits <= 1) ai.flurry = !!own && (!plan.route.includes(plan.flurry) || chance(state, 50));
    return press(state, f, ai.flurry && own ? plan.flurry : plan.route[Math.min(Math.max(o.comboHits, 1), plan.route.length) - 1]);
  }
  // in the Trasfigurazione he stands still as long as the other is far, or on the floor; then he is free to do anything
  if (isStill(f)) { if (dist > STILL_RANGE || isFallen(o)) return 0; }
  else if (!isActionable(f)) return 0;
  // a cloud in the way is cleared, any other trap is jumped
  if (trap?.near && !gives && dist > plan.melee) { if (trap.thin) { ai.busy = null; return IN.LIGHT; } ai.hold = fwd; return IN.UP | fwd; }
  if (easy && dist > plan.melee) { ai.hold = fwd; return fwd; }
  if (!easy && f.status.charged === 0 && (dist > CALM_RANGE || isFallen(o)) && chance(state, level.gloryPct)) return GLORY;
  // he gives room: he goes to and fro just out of the reach of the other, and strikes nobody. With the wall behind him there is none to give
  if (gives && !atWall(f)) {
    return goes(dist > reachOf(o, f) + getChar(f.charId).stats.walkF * level.thinkEvery && !trap?.near ? fwd : back);
  }
  // 5. far. Who goes at a thrower does not keep his distance between one throw and the next, nor throws more than others: what he has gained with his guard up would be lost
  if (dist > plan.melee) {
    const { stays, throws } = ai.goes ? AI_DEFAULT : { stays: forLevel(plan.stays, level), throws: forLevel(plan.throws, level) };
    if (!trap?.thin && chance(state, level.jumpPct)) { ai.hold = fwd; return IN.UP | fwd; }
    if (chance(state, level.specialPct * throws)) {
      const special = pick(state, plan.far);
      if (!isOut(state, f, special)) return press(state, f, special);
    }
    if (dist <= stays && !easy) return goes(dist <= stays - STEP_BACK ? back : 0);
    ai.hold = fwd;
    return fwd;
  }
  // 6. near: who guards, or has just guarded, is thrown
  const grab = getChar(f.charId).moves.throw;
  if (guards(o, grab) && inReach(dist, o, grab.hitbox) && chance(state, level.throwPct)) return THROW;
  // attack, or step back
  if (chance(state, level.attackPct)) {
    if (chance(state, level.specialPct)) return press(state, f, pick(state, plan.nearSpecial));
    let r = randInt(state, 100); const near = plan.close && dist < plan.close.within ? plan.close.near : plan.near;
    return press(state, f, near.find(([, share]) => (r -= share) < 0)[0]);
  }
  ai.hold = easy ? 0 : back;
  return ai.hold;
}
