import test from 'node:test';
import assert from 'node:assert/strict';
import { HUMANOID } from '../../src/data/rigs/humanoid.js';
import { blend, poseFor } from '../../src/render/poses.js';
import { lowestSole, lowestSupport, solve, soleOf } from '../../src/render/rig.js';
import { tipOfTool } from '../helpers/tool.js';
import { posesOnSheet, SHEET } from '../../src/render/pose-sheet.js';
import { rigOf } from '../../src/data/rigs/index.js';
import { SERPENT } from '../../src/data/rigs/serpent.js';
import { OWN } from '../../src/render/own/index.js';
import { beadsOf, LASHES } from '../../src/render/rosary.js';
import { getChar, ROSTER, ROSTER_ORDER } from '../../src/data/roster.js';
import { lay, settle } from '../../src/render/rigs.js';
import { lowestOf, tailOf } from '../../src/render/tail.js';
import { newFight, run, tap, place } from '../helpers/sim.js';
import { IN } from '../../src/sim/constants.js';

const KEY_POSES = Object.keys(HUMANOID.poses);
const IDS = HUMANOID.bones.map((b) => b.id);
const complete = (p) => IDS.every((id) => Number.isFinite(p.angles[id])) && Number.isFinite(p.turn.arms) && Number.isFinite(p.turn.legs) && Number.isFinite(p.root.dx) && Number.isFinite(p.root.dy);

test('every key pose has an angle for every bone', () => {
  assert.ok(KEY_POSES.length >= 25);
  for (const n of KEY_POSES) assert.ok(complete(HUMANOID.poses[n]), n);
});
test('blend at 0 and 1', () => {
  const a = HUMANOID.poses.idle, b = HUMANOID.poses.jab;
  assert.deepEqual(blend(HUMANOID, a, b, 0), a); assert.deepEqual(blend(HUMANOID, a, b, 1), b);
});
test('every move names a pose that exists', () => {
  for (const id of Object.keys(ROSTER)) {
    for (const [mid, m] of Object.entries(getChar(id).moves)) assert.ok(rigOf(getChar(id)).poses[m.pose], `${id}.${mid}: ${m.pose}`);
  }
});
test('poseFor gives a complete pose for every action', () => {
  const s = newFight();
  const f = s.fighters[0], c = getChar('babbo');
  for (const action of ['idle', 'walkF', 'walkB', 'crouch', 'jumpsquat', 'jump', 'hitstun', 'blockstun', 'knockdown',
    'down', 'getup', 'risorge', 'dizzy', 'crucified', 'finished', 'ko']) {
    f.action = action; f.actionTick = 3;
    assert.ok(complete(poseFor(f, c, 10)), action);
  }
});
test('on the first active tick of L1 the pose is jab', () => {
  const s = place(newFight(), 300, 700); const f = s.fighters[0];
  tap(s, IN.LIGHT);
  while (!(f.action === 'attack' && f.actionTick === 4)) run(s, 1);
  assert.deepEqual(poseFor(f, getChar('babbo'), s.tick), HUMANOID.poses.jab);
});

const ends = (name) => Object.fromEntries(solve(HUMANOID, HUMANOID.poses[name]).map((s) => [s.id, s]));

test('no joint bends the wrong way', () => {
  for (const n of KEY_POSES) {
    const a = HUMANOID.poses[n].angles;
    for (const l of ['armF', 'armB']) assert.ok(a[l + '_l'] >= a[l + '_u'] && a[l + '_l'] - a[l + '_u'] <= 160, `${n} ${l}`);
    for (const l of ['legF', 'legB']) assert.ok(a[l + '_l'] <= a[l + '_u'] && a[l + '_u'] - a[l + '_l'] <= 160, `${n} ${l}`);
  }
});
test('no ankle folds more than an ankle can', () => {
  for (const n of KEY_POSES) {
    const a = HUMANOID.poses[n].angles, flat = (Math.atan2(HUMANOID.foot.ankle, HUMANOID.foot.ball) * 180) / Math.PI;
    for (const l of ['F', 'B']) {
      const fold = a['foot' + l] + flat - (a[`leg${l}_l`] + 90); // 0: the sole square to the shin
      assert.ok(fold > -60 && fold < 40, `${n} foot${l} ${fold}`);
    }
  }
});
const HANDS = new Set(['turnkick', 'au', 'batido', 'catapult']);
test('no foot is in the floor, and on the ground one at least is on it', () => {
  const air = new Set(['jumpUp', 'jumpDown', 'jair', 'jairH', 'rise', 'uppercut', 'sawUp', 'fall', 'down', 'floored', 'rests', 'dead', 'onCross', 'scissors', 'leapUp', 'sitDown', 'flopped', 'stamps']);
  for (const n of KEY_POSES) {
    const low = lowestSole(HUMANOID, solve(HUMANOID, HUMANOID.poses[n]));
    assert.ok(low > -0.5, `${n}: ${low}`);
    if (!air.has(n) && !HANDS.has(n) && n !== 'jumpTop') assert.ok(low < 0.5, `${n}: ${low}`);
  }
  for (const n of HANDS) { // on his hands: both of them, and nothing else, on the floor
    const segs = solve(HUMANOID, HUMANOID.poses[n]);
    assert.ok(Math.abs(lowestSupport(HUMANOID, segs)) < 0.5, n); assert.ok(lowestSole(HUMANOID, segs) > 40, n);
    assert.ok(Math.abs(ends(n).armF_l.y2 - ends(n).armB_l.y2) < 0.5, n);
  }
});
test('a man on his feet has no fist as low as his soles', () => {
  for (const n of KEY_POSES) {
    if (HANDS.has(n) || ['down', 'floored', 'rests', 'flopped', 'dead', 'fall', 'scissors'].includes(n)) continue; // his legs are round a neck
    const segs = solve(HUMANOID, HUMANOID.poses[n]);
    assert.equal(lowestSupport(HUMANOID, segs), lowestSole(HUMANOID, segs), n);
  }
});
test('no knee is in the floor', () => {
  for (const n of KEY_POSES) for (const [id, s] of Object.entries(ends(n))) if (/^leg._u$/.test(id)) assert.ok(s.y2 >= 7, `${n} ${id}: ${s.y2}`);
});
test('the limb that strikes, or its tool, ends where the hitbox ends', () => {
  const R = 12; // the size of a fist or a foot: that much of it can be past the end of the bone, or of the box
  for (const id of [...new Set([...ROSTER_ORDER, ...Object.keys(OWN)])].filter((id) => rigOf(getChar(id)).foot)) {
    const c = getChar(id), k = c.stats.h / 200, rig = rigOf(c);
    for (const [mid, m] of Object.entries(c.moves)) {
      if (m.kind !== 'normal' && !m.prop || !m.hitbox) continue;
      const { [m.pose]: pose } = rig.poses, way = pose.flip ? -1 : 1, segs = solve(rig, pose, k), e = Object.fromEntries(segs.map((s) => [s.id, s])), h = m.hitbox;
      const limbs = [e.armF_l, e.armB_l].map((s) => ({ x: s.x2, y: s.y2 })).concat([e.footF, e.footB].map((s) => soleOf(rig, s).ball)).map(({ x, y }) => ({ x: way * x, y })); // who turns his back strikes behind him
      const whip = m.whips ?? 0, tip = (m.prop ? [tipOfTool(segs, m, k)] : limbs).map(({ x, y }) => ({ x: x + whip, y })).sort((a, b) => b.x - a.x)[0], short = h.x + h.w / 2 - tip.x;
      const why = `${id} ${mid} ${m.pose}: the tip is at ${tip.x.toFixed(1)}, ${tip.y.toFixed(1)}`;
      assert.ok(Math.abs(short) <= R, `${why}, ${short.toFixed(1)} from the front of the box`);
      assert.ok(tip.y >= h.y - R && tip.y <= h.y + h.h + R, `${why}, the box from ${h.y} to ${h.y + h.h}`);
    }
  }
});
test('the pose sheet has room for every pose of a fighter', () => {
  for (const id of Object.keys(ROSTER)) {
    const c = getChar(id), names = posesOnSheet(c), room = SHEET.cols * Math.floor(540 / SHEET.ch);
    assert.ok(names.length <= room, `${id}: ${names.length} poses, room for ${room}`);
    for (const m of Object.values(c.moves)) assert.ok(names.includes(m.pose), `${id} ${m.pose}`);
  }
});

// La Madonna, on a skeleton of her own
const HER = getChar('madonna'), K = HER.stats.h / 200;
const hers = (name, up = 0) => Object.fromEntries(solve(SERPENT, lay(SERPENT, SERPENT.poses[name], { floor: -up / K }), K).map((s) => [s.id, s]));
test('the serpent has every pose the game asks a skeleton for', () => {
  const moves = new Set(Object.values(ROSTER).flatMap((c) => [c.ducks, c.cowers, c.lies, c.wins, ...Object.values(c.moves).flatMap((m) => [m.pose, m.via, m.lift, m.then, m.falls, m.sits, m.helper?.pose, m.helper?.via].flat())]));
  const nails = ['nail1', 'nail2', 'onCross']; // In Croce is done to Gesù alone
  for (const name of KEY_POSES) if (!moves.has(name) && !nails.includes(name)) assert.ok(SERPENT.poses[name], name);
});
test('on the floor she lies on the line she stands on, in every pose but those in the air or on her hands: a tail that bows away does not hang over her shadow', () => {
  const free = Object.keys(SERPENT.poses).filter((n) => SERPENT.poses[n].tail.free); assert.deepEqual(free.sort(), ['fall', 'jair', 'jairH', 'tailUp']);
  for (const [name, pose] of Object.entries(SERPENT.poses)) {
    const low = lowestOf(tailOf(SERPENT), lay(SERPENT, pose, { floor: 0 }).tail.at.map(([, y]) => y)), standing = settle(SERPENT, pose, { floor: 0 });
    assert.ok(low > -0.01, `${name}: ${low}`); if (free.includes(name)) { assert.equal(standing, pose); continue; }
    assert.ok(low < 2.1, `${name}: ${low}`); // as much as poses.py allows
    assert.ok(Math.abs(lowestOf(tailOf(SERPENT), lay(SERPENT, standing, { floor: 0 }).tail.at.map(([, y]) => y))) < 0.01, name);
  }
});
test('what she strikes with is in the box: a hand, her teeth, the tip of the tail or the cross of her rosary', () => {
  const R = 12;
  for (const [mid, m] of Object.entries(HER.moves)) {
    if (!m.hitbox) continue;
    const e = hers(m.pose, m.air ? 40 : 0), h = m.hitbox, front = h.x + h.w / 2, ends = ['armF_l', 'armB_l', 'head', 'tail8'].map((id) => ({ id, x: e[id].x2, y: e[id].y2 }));
    if (m.pose === LASHES) { const { x, y } = beadsOf(m.startup, m).beads.at(-1); ends.push({ id: 'cross', x: e.armF_l.x2 + x, y: e.armF_l.y2 + y }); }
    const inside = ends.filter((p) => Math.abs(p.x - h.x) <= h.w / 2 + R && p.y >= h.y - R && p.y <= h.y + h.h + R);
    assert.ok(inside.length, `${mid} ${m.pose}: ${JSON.stringify(ends)}`);
    if (m.kind === 'normal') assert.ok(inside.some((p) => Math.abs(front - p.x) <= R), `${mid} ${m.pose}: nothing at the front of the box, ${front}: ${JSON.stringify(inside)}`);
  }
});
test('her head is where she can be hit: standing, crouching, slithering, at the top of the jump', () => {
  const { h, crouchH } = HER.stats;
  for (const [name, top, up] of [['idle', h], ['breath', h], ['walkA', h], ['walkB', h], ['crouch', crouchH], ['crouchBlock', crouchH], ['slither', HER.moves.strisciata.hurtbox.h], ['jumpUp', h, 105], ['jumpDown', h, 105]]) {
    const over = hers(name, up).head.y2 - top;
    assert.ok(over <= 5 && over >= -15, `${name}: ${over}`);
  }
});
test('her elbows bend the right way', () => {
  for (const [name, { angles: a }] of Object.entries(SERPENT.poses)) for (const l of ['armF', 'armB']) assert.ok(a[l + '_l'] >= a[l + '_u'] && a[l + '_l'] - a[l + '_u'] <= 160, `${name} ${l}`);
});
