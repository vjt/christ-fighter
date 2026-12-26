import { rigOf } from '../data/rigs/index.js';
import { getMove, movePhase, strikeOf } from '../sim/moves.js';
import { RULES } from '../sim/constants.js';
import { girthOf } from './body.js';
import { lowestSole, soleOf, solve } from './rig.js';
import { lay, settle } from './rigs.js';
import { mixTails } from './tail.js';

const MAX_FOLD = 160; // degrees

const lerp = (a, b, t) => a * (1 - t) + b * t; // exact at both ends, unlike a + (b - a) * t
const clamp01 = (t) => Math.max(0, Math.min(1, t));

export const easeOut = (t) => 1 - (1 - t) * (1 - t);
export const easeInOut = (t) => t * t * (3 - 2 * t);
const bump = (t) => 16 * t * t * (1 - t) * (1 - t); // 0 at both ends, where it stands still, and 1 in the middle
// Goes below 0 first (the wind-up), then arrives at 1 at full speed. `s` is how far back it goes.
const windUp = (t, s) => t * t * ((s + 1) * t - s);

// `t` outside 0..1 goes past a pose; elbows and knees still stop where they stop. Between a pose that faces the
// opponent and one that turns its back (`flip`) he goes through the crouch, the pose that changes least when it turns, or through `over`: the leg
// that is up in it stays up, and is on the other side of him then.
const crossed = (pose) => ({ ...pose, angles: Object.fromEntries(Object.entries(pose.angles).map(([id, v]) => [id.replace(/^(leg|foot)([FB])/, (_, l, s) => l + (s === 'F' ? 'B' : 'F')), v])) });
export function blend(rig, a, b, t, over) {
  if (!a.flip !== !b.flip) {
    const hinge = rig.poses[over ?? 'crouch'], turning = ({ flip }) => (flip ? { ...(over ? crossed(hinge) : hinge), flip } : hinge);
    return t < 0.5 ? blend(rig, a, turning(a), 2 * t) : blend(rig, turning(b), b, 2 * t - 1);
  }
  const angles = {};
  for (const id of Object.keys(a.angles)) angles[id] = lerp(a.angles[id], b.angles[id], t);
  for (const { id, parent, bend } of rig.bones) {
    if (!bend) continue;
    const fold = bend * (angles[id] - angles[parent]);
    if (fold < 0) angles[id] = angles[parent];
    else if (fold > MAX_FOLD) angles[id] = angles[parent] + bend * MAX_FOLD;
  }
  return {
    root: { dx: lerp(a.root.dx, b.root.dx, t), dy: lerp(a.root.dy, b.root.dy, t) },
    turn: { arms: lerp(a.turn.arms, b.turn.arms, t), legs: lerp(a.turn.legs, b.turn.legs, t) },
    angles, ...(a.flip && { flip: true }), ...(a.tail && { tail: mixTails(a.tail, b.tail, t) }),
  };
}

// Between two poses that stand on the floor: so does what is between them.
export function blendPlanted(rig, a, b, t, over) {
  if (t === 0) return a;
  if (t === 1) return b;
  return settle(rig, blend(rig, a, b, t, over), { floor: 0 });
}

// The same, with his hips `down` units lower: he bends his legs and his back as on the way to `ducked`, and no farther. His arms do what they did.
export function sunk(rig, pose, ducked, down) {
  let bent = pose, low = 0, high = 1, least = 0, most = pose.root.dy - ducked.root.dy;
  for (let n = 0; n < 4 && down > 0; n++) { // the share of the way, nearer each time: it is almost straight
    const t = most > down ? low + ((high - low) * (down - least)) / (most - least) : high, angles = { ...(bent = blendPlanted(rig, pose, ducked, t)).angles }, fell = pose.root.dy - bent.root.dy;
    for (const id in angles) if (id.startsWith('arm')) angles[id] = pose.angles[id];
    bent = { ...bent, angles }; if (fell < down) { low = t; least = fell; } else { high = t; most = fell; }
  }
  return bent;
}

// He flies: up, gathered at the top, and down as he will stand, by the speed he has; and all of him leans to where he goes, LEAN degrees for each unit of a tick, least at both ends.
const LEAN = 2;
function flying(rig, { vx = 0, vy, facing }, { jumpVy }) {
  const { jumpUp, jumpTop, idle } = rig.poses, t = clamp01((jumpVy - vy) / (2 * jumpVy)), top = bump(t), lean = LEAN * vx * (facing ?? 1) * top;
  const pose = blend(rig, blend(rig, jumpUp, idle, easeInOut(t)), jumpTop, top);
  return { ...pose, angles: Object.fromEntries(Object.entries(pose.angles).map(([id, v]) => [id, v - lean])) };
}
// From the floor into the flight, `t` ticks after he began to bend. His hips go down from where they were, and up: PUSH ticks after the floor has let him go they are where the flight has them, as fast as it is.
// Until his legs are straight his feet stay on the floor. How deep he goes comes from how long he may: SQUAT is what the bend would be without the way up.
const PUSH = 3, SQUAT = 32;
function leaping(rig, char, f, from, ducked, t) {
  const { jumpVy, jumpSquat, gravity, h } = char.stats, k = (h / 200) * (f.scale ?? 1), all = jumpSquat + PUSH, s = t / all, up = Math.max(0, f.y) / k;
  const there = ((PUSH + 1) * (jumpVy - (gravity * PUSH) / 2)) / k, speed = (jumpVy - gravity * (PUSH + 0.5)) / k;
  const hips = lerp(from.root.dy, there, easeInOut(s)) - all * speed * s * s * (1 - s) - SQUAT * bump(s);
  const free = blend(rig, from, flying(rig, up ? f : { ...f, vy: jumpVy }, char.stats), easeInOut(s)), stands = settle(rig, free, { floor: 0 }), down = stands.root.dy - hips;
  const pose = down > 0 ? sunk(rig, stands, ducked, down) : free;
  return { ...pose, root: { dx: pose.root.dx, dy: (down > 0 ? pose.root.dy : hips) - up } };
}

const ballX = (rig, pose, foot) => soleOf(rig, solve(rig, pose).find((s) => s.id === foot)).ball.x;

// The walk follows the ground covered, not the clock, and the ball of the foot that carries the weight goes
// back exactly as much as the body goes forward: it does not slide. Who has no feet sways instead.
function walkPose(rig, f, scale) {
  const POSES = rig.poses, steps = (f.facing * f.x) / (rig.step * scale);
  const phase = (steps - 2 * Math.floor(steps / 2)) * 2; // 0..4: A, passA, B, passB
  const cycle = [POSES.walkA, POSES.passA, POSES.walkB, POSES.passB];
  const i = Math.floor(phase) % 4, t = phase - Math.floor(phase), foot = i < 2 ? 'footF' : 'footB';
  const a = cycle[i], b = cycle[(i + 1) % 4];
  if (!rig.bones.some((bone) => bone.foot)) return blend(rig, a, b, easeInOut(t));
  const pose = blendPlanted(rig, a, b, t);
  const off = lerp(ballX(rig, a, foot), ballX(rig, b, foot), t) - ballX(rig, pose, foot);
  return { ...pose, root: { dx: pose.root.dx + off, dy: pose.root.dy } };
}

// The pose turned forward around its middle, `turns` times, rolling on the floor.
function rolled(char, pose, turns) {
  const rig = rigOf(char), segs = solve(rig, pose), xs = segs.flatMap((s) => [s.x1, s.x2]), ys = segs.flatMap((s) => [s.y1, s.y2]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const a = -2 * Math.PI * turns, x = rig.root.x + pose.root.dx - cx, y = rig.root.y + pose.root.dy - cy;
  const turned = {
    ...pose, angles: Object.fromEntries(Object.entries(pose.angles).map(([id, v]) => [id, v - 360 * turns])),
    root: { dx: cx + x * Math.cos(a) - y * Math.sin(a) - rig.root.x, dy: cy + x * Math.sin(a) + y * Math.cos(a) - rig.root.y },
  };
  const is = solve(rig, turned), r = girthOf(char, turned, 1), body = is.filter((s) => !s.id.startsWith('foot'));
  const low = Math.min(lowestSole(rig, is), ...body.map((s) => Math.min(s.y1, s.y2) - r[s.id]));
  return { ...turned, root: { dx: turned.root.dx, dy: turned.root.dy - low } };
}

// The pose with the legs of a run under it, as much as `much`.
function running(rig, f, pose, scale, much) {
  const run = walkPose(rig, f, scale), legs = ([id]) => /^(leg|foot)/.test(id);
  const under = { root: { dx: pose.root.dx, dy: run.root.dy }, turn: { arms: pose.turn.arms, legs: run.turn.legs },
    angles: { ...pose.angles, ...Object.fromEntries(Object.entries(run.angles).filter(legs)) } };
  return blendPlanted(rig, pose, settle(rig, under, { floor: 0 }), much);
}

// A move from the pose it starts in: wind-up, the key pose on the first active tick (that is where the
// hitbox is), a little past it, and back to the stance. The harder the move hits, the wider the swing. A move that
// `turns` rolls that many times in its active ticks, one that `runs` runs. `via`: the pose the start-up goes through, or
// several, in place of a wind-up, and `around`: the `arm` that goes on his outer side, not across him, by the whole `turns` that its angles take when it leaves each of them; `then`: the one that follows if the move hits. Of a move that `rise`s, `falls`: the pose he comes down in, `sits`: that on the floor.
const VIA = 0.65, THROW = 8, RAISE = 24; // a share of the start-up; ticks
// Of who throws with more than his hands (grab.js): `much` 0, the pose of the throw, 1, the one that he lifts him in (`lift`), 2, the last one (`then`).
export function lifting(rig, m, much) {
  const at = [m.pose, m.lift, m.then].map((name) => rig.poses[name]); return much < 1 ? blendPlanted(rig, at[0], at[1], much) : blendPlanted(rig, at[1], at[2], much - 1);
}
// The same pose, from where that arm goes round behind him: a turn more in its angles, or less.
const outward = (pose, arm, turns) => ({ ...pose, angles: { ...pose.angles, [`${arm}_u`]: pose.angles[`${arm}_u`] + 360 * turns, [`${arm}_l`]: pose.angles[`${arm}_l`] + 360 * turns } });
function attackPose(char, f, m, from, stance) {
  const rig = rigOf(char), POSES = rig.poses, pose = POSES[m.pose];
  const force = strikeOf(m).hitstop ?? 0, active = m.active || 0;
  const mix = f.y === 0 ? blendPlanted : blend;
  if (f.lifted !== undefined) return lifting(rig, m, f.lifted);
  if (m.still) return mix(rig, from, blendPlanted(rig, pose, POSES.breath, 0.08 * (1 - Math.cos(f.actionTick / 11))), easeInOut(clamp01(f.actionTick / RAISE))); // he gets into it, and stays there breathing
  const through = (t, was) => {
    const ways = [was, ...[m.via].flat().map((name) => POSES[name])], n = ways.length - 1, u = (t / VIA) * n, i = Math.min(n, Math.floor(u)), turns = m.around?.turns[i - 1], left = turns ? outward(ways[i], m.around.arm, turns) : ways[i];
    return i < n ? mix(rig, left, ways[i + 1], easeOut(u - i)) : mix(rig, left, pose, ((t - VIA) / (1 - VIA)) ** 2);
  };
  if (movePhase(f, m) === 'startup') {
    const t = f.actionTick / m.startup;
    if (m.via && !pose.flip) return through(t, from);
    return mix(rig, from, pose, pose.flip ? t : windUp(t, m.lift ? 0 : force / 3.5), m.via); // to turn his back is a wind-up already
  }
  if (m.rise) { // in the air until it lands, then `stun` counts the landing recovery down
    if (f.y > 0 || f.vy > 0) return blend(rig, pose, POSES[m.falls ?? 'jumpDown'], easeInOut(clamp01(-f.vy / m.rise)));
    return blendPlanted(rig, POSES[m.sits ?? char.ducks ?? 'crouch'], POSES.idle, easeInOut(clamp01(1 - f.stun / m.landRecovery)));
  }
  const since = f.actionTick - m.startup;
  if (m.then && f.moveConnect === 'hit') {
    const thrown = POSES[m.then];
    return since < THROW ? mix(rig, pose, thrown, easeOut(since / THROW)) : mix(rig, thrown, stance, easeInOut(clamp01((since - THROW) / (active + m.recovery - THROW))));
  }
  if (since > 0 && since < active) {
    if (m.turns) return rolled(char, pose, (m.turns * since) / active);
    if (m.runs) return running(rig, f, pose, char.stats.h / 200, Math.min(1, since / 3, (active - since) / 3));
  }
  const { shots } = m.projectile ?? {}, next = shots?.findIndex(({ at }) => since < at); // he throws several: each as he threw the first one
  if (next > 0) return through((since - shots[next - 1].at) / (shots[next].at - shots[next - 1].at), pose);
  const past = force / (pose.flip ? 200 : 100); // with his back turned he comes from the crouch, twice as fast
  if (since < active) return mix(rig, from, pose, 1 + past * Math.sin((Math.PI * since) / active), m.via);
  if (!m.recovery) return pose;
  const last = shots ? shots.at(-1).at : active;
  return mix(rig, pose, stance, easeInOut(clamp01((since - last) / (active + m.recovery - last))), m.via);
}

// A second body that is him again (`helper` with a `pose`): what it does is a move of its own, from the stance and back.
export const helperPose = (char, helper, tick) => { const rig = rigOf(char), { idle } = rig.poses; return lay(rig, attackPose(char, { y: 0, actionTick: tick }, helper, idle, idle), { floor: 0 }); };

// The getting up goes through two poses, at these shares of its time: on one hand, then on one knee. Straight from the back to the
// knee the near leg, which goes from before him to behind him, would pass through the floor.
const PROPPED = 0.3, KNEEL = 0.6;

// The pose of a fighter on this tick. `tick` is the match tick (for the breathing), `from` the pose the
// current action started in (the stance if unknown). Of a fighter, if they are poses of his own: `ducks`, he is crouched,
// `cowers`, he is hit there and guards, `lies`, he is on the floor.
export function poseFor(f, char, tick, from = null) {
  const { jumpVy, jumpSquat, gravity, h } = char.stats, rig = rigOf(char), POSES = rig.poses, ducked = POSES[char.ducks ?? 'crouch'];
  const stance = f.action === 'jump' || f.y > 0 ? flying(rig, f, char.stats) : f.crouching ? ducked : POSES.idle;
  switch (f.action) {
    case 'idle': return blendPlanted(rig, POSES.idle, POSES.breath, (1 - Math.cos(tick / 11)) / 2);
    case 'walkF': case 'walkB': return walkPose(rig, f, h / 200);
    case 'crouch': return ducked;
    case 'jumpsquat': return leaping(rig, char, f, from || POSES.idle, ducked, f.actionTick);
    case 'jump': {
      const t = jumpSquat + (jumpVy - f.vy) / gravity - 1; // by his speed: after a blow in the air his ticks are counted again
      return from && t < jumpSquat + PUSH ? leaping(rig, char, f, from, ducked, t) : stance;
    }
    case 'attack': {
      const m = getMove(f);
      return m ? attackPose(char, f, m, from || stance, stance) : stance;
    }
    case 'kneels': return blendPlanted(rig, from || POSES.idle, POSES.crouch, f.bowed); // under a hand (grab.js); the match has no such thing
    case 'hitstun': return POSES.hit;
    case 'blockstun': return f.crouching ? POSES[char.cowers ?? 'crouchBlock'] : POSES.block;
    case 'knockdown': return POSES.fall;
    case 'down': case 'ko': return POSES[char.lies ?? 'down'];
    case 'getup': {
      const t = clamp01(f.actionTick / RULES.GETUP_TICKS);
      if (t < PROPPED) return blend(rig, from || POSES[char.lies ?? 'down'], POSES.propped, (t / PROPPED) ** 2);
      if (t < KNEEL) return blendPlanted(rig, POSES.propped, POSES.getup, (t - PROPPED) / (KNEEL - PROPPED));
      return blendPlanted(rig, POSES.getup, POSES.idle, easeOut((t - KNEEL) / (1 - KNEEL)));
    }
    case 'risorge': return f.carisma && f.carisma.rising > 30 ? POSES.dead : POSES.getup;
    case 'dizzy': case 'finished': return blendPlanted(rig, POSES.dizzy, POSES.breath, 0.2 + 0.2 * Math.sin(tick / 14));
    case 'nail1': return POSES.nail1; // In Croce: one hand, then the other
    case 'nail2': return POSES.nail2;
    case 'crucified': return POSES.onCross;
    default: return POSES.idle;
  }
}
