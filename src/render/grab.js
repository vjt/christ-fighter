import { RULES, STAGE } from '../sim/constants.js';
import { getMove } from '../sim/moves.js';
import { getChar } from '../data/roster.js';
import { rigOf } from '../data/rigs/index.js';
import { createCut } from './cut.js';
import { blendPlanted, easeOut, lifting } from './poses.js';
import { solve } from './rig.js';
import { headTop } from './skin-cutout.js';

// While the game stands still for a command grab, the one who is taken is drawn in the hands of the other, off the
// floor, or in her coils, where he stands (`held`: he is drawn between the parts of her tail). The simulation knows nothing of it: he stays where he was, and flies from there when time goes on.
const LIFT = 30, SEIZE = 5, SWING = 6; // units; ticks to pull him in, and to bring him down again for the throw
const HEAVE = 12;                      // units he is off the floor at the end of the hold of a throw, at least
const SHOULDERS = 0.773;               // of the height of anybody, over his feet: where who throws has him
const smooth = (t) => t * t * (3 - 2 * t);
const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;

// Where a fighter holds `f` in the pose of a move: how far in front of him, and how far off the floor. Who is short goes up to the hands, so that they do not have him by the face.
function holdOf(char, move, f) {
  const rig = rigOf(char), pose = rig.poses[move.pose], k = char.stats.h / 200;
  if (pose.tail) return { x: pose.tail.at[0] * k, up: 0 };
  const hands = solve(rig, pose, k).filter((s) => (move.by ? s.id === move.by : /^arm._l$/.test(s.id)));
  return { x: mean(hands.map((s) => s.x2)), up: Math.max(move.kind === 'throw' ? HEAVE : LIFT, mean(hands.map((s) => s.y2)) - SHOULDERS * getChar(f.charId).stats.h) };
}
// Where the taken one of a throw is: at the hands, but no nearer than the two bodies can stand.
function reach(att, f, move) {
  const own = getChar(att.charId), hold = holdOf(own, move, f), x = Math.max(hold.x, (own.stats.w + getChar(f.charId).stats.w) / 2);
  return { at: Math.max(STAGE.WALL_L, Math.min(STAGE.WALL_R, att.x + att.facing * x)), up: hold.up };
}

// The throws that are not done with two hands on his shoulders, by the `by` of the throw. `by`: the bones that have him, at their ends; `at`: where they have him, in heights of his from the middle of
// him, up and behind; `turn`: radians he is turned by, his head to where he looks, once he is lifted and when he is let go; `ticks`: when he is lifted, and when the throw begins; `off`: how far who throws
// is in it when he lets go (lifting() of poses.js). `leaps`: who throws goes to him, and not he to who throws. `shakes`: how many times he is let down before the throw, by how much of the way up, and how many
// radians he swings, back the first time and forward the next. `whirls`: the ticks in which the two turn once round each other; at the blow, HOLD_TICKS, they have hardly begun, and the star is before who throws.
// `spins`: she turns her back to him under the hand that has him, and he goes over her shoulder.
// `kneels`: he stays on the floor, and the hand, on his head, bows him down as low as he gets.
export const WAYS = {
  sack: { by: /^arm._l$/, at: [-0.5, 0], turn: [1.85, 1.6], ticks: [10, 13], off: 1.35 },           // by the feet: on the back, as the sack is carried, and over the head
  lapels: { by: /^arm._l$/, at: [0.2, -0.13], turn: [-0.14, -0.55], ticks: [5, 16], off: 1.4, shakes: [2, 0.85, 0.55] }, // by the chest, off the floor, and shaken
  hug: { by: /^arm._l$/, at: [0.02, 0.02], turn: [-0.1, 0.35], ticks: [4, 17], off: 1.4, whirls: [8, 20] }, // round his waist, for who throws is the shortest, and they go round
  collar: { by: /^armB_l$/, at: [0.26, 0.09], turn: [0.33, -0.7], ticks: [6, 8], off: 1.9, spins: true }, // by the collar, over the shoulder, without a look
  blessing: { by: /^armF_l$/, ticks: [10, 10], off: 1, kneels: true }, // a hand on his head
  legs: { by: /^leg._l$/, at: [0.29, 0.12], turn: [-0.2, -0.5], ticks: [8, 12], off: 1.6, leaps: true }, // two legs round the neck
};
const AFTER = 6, FALLS = 12; // ticks in which he ends it, once he let go; ticks in which who leaped and took nobody is on the floor again
// How far he is in it, as lifting() counts it (poses.js), `t` ticks after he has him.
const shaken = ({ ticks: [up, from], shakes: [often] = [0] }, t) => Math.sin(Math.PI * often * Math.max(0, Math.min(1, (t - up) / (from - up)))); // -1 to 1
const muchOf = (way, move, t) => { const { ticks: [up, from], off, shakes: [, far] = [0, 0] } = way; return smooth(Math.min(1, t / up)) - far * shaken(way, t) ** 2 + (off - 1) * Math.max(0, (t - from) / (RULES.HOLD_TICKS + move.hitstop - from)) ** 2; };
// Where the bones that hold end, ahead of him and up; and the point that they hold, from the floor under who is turned by `turn`.
function clasp(own, move, { by }, much) {
  const rig = rigOf(own), ends = solve(rig, lifting(rig, move, much), own.stats.h / 200).filter((s) => by.test(s.id));
  return { x: mean(ends.map((s) => s.x2)), y: mean(ends.map((s) => s.y2)) };
}
// Who throws over her shoulder has her back to him as soon as the hand is behind her.
const looking = (f, move, way, much) => (way.spins && clasp(getChar(f.charId), move, way, much).x < 0 ? { facing: -f.facing } : {});
const point = ({ stats: { h } }, { at: [up, behind] }, turn) => ({ x: h * (behind * Math.cos(turn) - up * Math.sin(turn)), y: h * (0.5 + up * Math.cos(turn) + behind * Math.sin(turn)) });
const inside = (x) => Math.max(STAGE.WALL_L, Math.min(STAGE.WALL_R, x));
// Units who leaps is from his place, ahead and up, when his legs are round the neck of `f`, or, if the throw cannot take him there, as far as it could.
function leap(att, f, move, way) {
  if (!way.leaps) return { x: 0, y: 0 };
  const has = clasp(getChar(att.charId), move, way, 0), neck = point(getChar(f.charId), way, 0);
  const { x, w } = move.hitbox, far = x + (w + getChar(f.charId).stats.w) / 2; return { x: Math.max(0, Math.min(far, (f.x - att.x) * att.facing) + neck.x - has.x), y: neck.y - has.y };
}
// The top of the head of `f`, ahead of his feet and up, when he is bowed down by so much: 0, he stands, 1, he is in a crouch.
function crown(f, much) {
  const rig = rigOf(f), { idle, crouch } = rig.poses, k = f.stats.h / 200, head = solve(rig, blendPlanted(rig, idle, crouch, much), k).find(({ id }) => id === 'head');
  return { x: head.x2, y: Math.max(head.y1, head.y2) + headTop(f.id) * k };
}
// The part of the way from 0 to 1 at which `high(part)`, which only falls, is down at `y`.
function downTo(high, y) { let [a, b] = [0, 1]; if (high(b) >= y) return b; if (high(a) <= y) return a; for (let i = 0; i < 12; i++) { const mid = (a + b) / 2; if (high(mid) > y) a = mid; else b = mid; } return b; }
// How far who throws gets in it, with the hand on the head of `f`, who gets no lower than his crouch.
const lowest = (own, move, way, f) => downTo((much) => clasp(own, move, way, much).y, crown(f, 1).y);

// The two of such a throw. `att`: who throws, `f`: the other one, `t`: ticks since he has him. `one`: which of them is asked for.
function carried(att, f, move, way, t, one) {
  if (way.kneels) {
    const own = getChar(att.charId), his = getChar(f.charId), up = smooth(Math.min(1, t / way.ticks[0])), much = up * lowest(own, move, way, his); if (one === att) return { x: att.x, y: 0, lifted: much };
    const bowed = up * downTo((part) => crown(his, part).y, clasp(own, move, way, much).y), feet = inside(att.x + att.facing * (clasp(own, move, way, much).x + crown(his, bowed).x));
    return { x: f.x + (feet - f.x) * up, y: 0, action: 'kneels', bowed };
  }
  const much = muchOf(way, move, t), up = smooth(Math.min(1, t / way.ticks[0])), off = Math.max(0, much - 1) / (way.off - 1), { x, y: high } = leap(att, f, move, way);
  const turn = way.turn[0] * up + (way.turn[1] - way.turn[0]) * off - (way.shakes?.[2] ?? 0) * shaken(way, t), has = clasp(getChar(att.charId), move, way, much), at = point(getChar(f.charId), way, turn), y = Math.max(high * (1 - off), at.y - has.y); // the feet of the other one are not under the floor
  const [starts, ends] = way.whirls ?? [Infinity, Infinity], round = t > starts ? 2 * Math.PI * smooth(Math.min(1, (t - starts) / (ends - starts))) : 0, along = Math.cos(round), looks = along < 0 ? { facing: -one.facing } : {}, far = way.spins ? Math.abs(has.x) : has.x; // seen from the side, he goes past him before him and comes back behind him
  if (one === att) return { x: inside(att.x + att.facing * x), y, lifted: much, astride: !!way.leaps, ...looks, ...looking(att, move, way, much) };
  return { x: f.x + (inside(att.x + att.facing * (x + (far - at.x) * along)) - f.x) * up, y: (y + has.y - at.y) * Math.sin((Math.PI * up) / 2), turn, ...looks, ...(way.spins && { front: false, beside: -Math.sqrt(Math.max(0, clasp(getChar(att.charId), move, way, 1).x ** 2 - far ** 2)) }), ...(way.whirls && { front: Math.sin(round) > 0, beside: (has.x - at.x) * Math.sin(round) }) }; // up before over: there is a head on the way
}

// `f`, as he is drawn in such a throw, his own (`throws`) or that of the other one.
function inWay(state, f, other, way, throws) {
  const [att, def] = throws ? [f, other] : [other, f], move = getMove(att), { startup, active, recovery, hitstop, launch } = move;
  const t = def.action === 'held' ? def.actionTick : att.moveConnect === 'hit' && state.hitstop > 0 && def.action === 'knockdown' && def.actionTick === 0 ? RULES.HOLD_TICKS + hitstop - state.hitstop : null;
  if (t !== null) return { ...f, ...(throws ? { action: 'attack', actionTick: startup } : { action: 'hitstun', actionTick: t, held: true }), flies: 2 * launch.vy, ...carried(att, def, move, way, t, throws ? att : def) };
  const since = f.actionTick - startup - active; if (!throws) return f;
  if (f.moveConnect === 'hit') {
    if (since >= AFTER && !way.spins) return f;
    const from = way.kneels ? lowest(getChar(f.charId), move, way, getChar(other.charId)) : way.off, lifted = since < AFTER ? from + (2 - from) * easeOut(Math.max(0, since) / AFTER) : 2 - smooth((since - AFTER) / (recovery - AFTER)); return { ...f, lifted, ...looking(f, move, way, lifted) }; // and she turns round again
  }
  if (!way.leaps) return f;
  const { x, y } = leap(att, def, move, way), much = smooth(Math.min(1, f.actionTick / startup)) * (1 - Math.min(1, Math.max(0, since) / FALLS) ** 2);
  return { ...f, x: inside(f.x + f.facing * x * much), y: y * much };
}

// Who is drawn, and where: `actors` as they are, but for the one who is held.
export function inHands(state, actors) {
  return actors.map((f) => {
    const att = state.fighters[1 - f.idx], held = f.action === 'held';
    const throws = (f.action === 'attack' || (held && f.moveId)) && WAYS[getMove(f)?.by], thrown = !throws && (held || (att.action === 'attack' && f.action === 'knockdown')) && WAYS[getMove(att)?.by];
    if (throws || thrown) return inWay(state, f, att, throws || thrown, !!throws);
    if (held && f.moveId) return { ...f, action: 'attack', actionTick: getMove(f).startup }; // he who takes: in the middle of his blow, as long as he holds
    const move = held || att.action === 'attack' ? getMove(att) : null;
    if (held || (move?.kind === 'throw' && att.moveConnect === 'hit' && state.hitstop > 0 && f.action === 'knockdown' && f.actionTick === 0)) {
      const { at, up } = reach(att, f, move), ticks = held ? f.actionTick : RULES.HOLD_TICKS + move.hitstop - state.hitstop;
      const near = smooth(Math.min(1, ticks / SEIZE)), last = held ? 1 : smooth(Math.min(1, state.hitstop / SWING)), high = smooth(Math.min(1, ticks / RULES.HOLD_TICKS));
      return { ...f, action: 'hitstun', actionTick: ticks, x: f.x + (at - f.x) * near * last, y: up * high * last, held: true };
    }
    if (!move || !move.grab || att.moveConnect !== 'hit' || state.hitstop === 0 || f.action !== 'knockdown' || f.actionTick > 0) return f;
    const since = move.hitstop - state.hitstop, much = smooth(Math.min(1, since / SEIZE, state.hitstop / SWING));
    const hold = holdOf(getChar(att.charId), move, f), at = Math.max(STAGE.WALL_L, Math.min(STAGE.WALL_R, att.x + att.facing * hold.x));
    return { ...f, action: 'hitstun', actionTick: since, x: f.x + (at - f.x) * much, y: hold.up * much, held: true };
  });
}

// A hit, as it is to be seen: that of a throw is on him where he is drawn, in the hands or on a back; where the match has him it would strike who throws, or nobody.
export function whereHit(e, state) {
  if (e.type !== 'hit' || getChar(state.fighters[e.attacker].charId).moves[e.move]?.kind !== 'throw') return e;
  const { x, y, charId } = inHands(state, state.fighters)[e.defender]; return { ...e, x, y: y + getChar(charId).stats.h / 2 };
}

// The same from one frame to the next: who gets free is not at once where the simulation has him, he goes the rest of the way in SWING ticks; and who is thrown from over the head of the other one,
// or from between his legs, as he flies (`flies`: for how many ticks).
export function createHands() {
  const cut = createCut(); let off = [null, null], tick = 0;
  return (state, actors) => {
    if (cut(state)) off = [null, null];
    const gone = state.tick - tick; tick = state.tick;
    return inHands(state, actors).map((f, i) => {
      const was = off[i], { action } = state.fighters[f.idx];
      if (action === 'held' || f.flies) { const all = action === 'held' ? SWING : f.flies; off[i] = { x: f.x - actors[i].x, y: f.y - actors[i].y, turn: f.turn ?? 0, all, left: all }; return f; }
      if (!was || f.held || (was.left -= gone) <= 0) { off[i] = null; return f; }
      const t = was.left / was.all, much = was.all === SWING ? smooth(t) : t, turn = was.turn * much ** 3; return { ...f, x: f.x + was.x * much, y: f.y + was.y * much, ...(turn && { turn }) };
    });
  };
}
