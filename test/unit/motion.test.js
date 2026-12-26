import test from 'node:test';
import assert from 'node:assert/strict';
import { HUMANOID } from '../../src/data/rigs/humanoid.js';
import { rigOf } from '../../src/data/rigs/index.js';
import { getChar, ROSTER, ROSTER_ORDER } from '../../src/data/roster.js';
import { cpuInput } from '../../src/ai/cpu.js';
import { IN, RULES } from '../../src/sim/constants.js';
import { hashState } from '../../src/sim/hash.js';
import { step } from '../../src/sim/step.js';
import { createMotion } from '../../src/render/motion.js';
import '../../src/render/own/index.js';
import { lowestSole, solve, soleOf } from '../../src/render/rig.js';
import { lay } from '../../src/render/rigs.js';
import { newFight, place } from '../helpers/sim.js';

const POSES = HUMANOID.poses;
const segsOf = (pose, scale = 1) => Object.fromEntries(solve(HUMANOID, pose, scale).map((s) => [s.id, s]));
const lowestFoot = (pose) => lowestSole(HUMANOID, solve(HUMANOID, pose));
// plays `inputs` (one per tick, fighter 0) and gives the pose drawn on every tick
function film(s, inputs) {
  const motion = createMotion(), [f0] = s.fighters, c = getChar(f0.charId);
  motion.pose(s, f0, c);
  return inputs.map((bits) => { step(s, [bits, 0]); return { pose: motion.pose(s, f0, c), action: f0.action, at: f0.actionTick, x: f0.x, y: f0.y }; });
}

test('a move has a whole pose on every one of its ticks', () => {
  for (const id of Object.keys(ROSTER)) {
    const c = getChar(id);
    for (const [mid, m] of Object.entries(c.moves)) {
      const s = place(newFight({ chars: [id, 'babbo'] }), 300, 700), [f] = s.fighters, motion = createMotion();
      motion.pose(s, f, c);
      Object.assign(f, { action: 'attack', moveId: mid, y: m.air ? 40 : 0 });
      for (f.actionTick = 0; f.actionTick < m.startup + (m.active || 0) + m.recovery; f.actionTick++) {
        s.tick += 1;
        const { root, turn, angles } = motion.pose(s, f, c);
        for (const v of [root.dx, root.dy, turn.arms, turn.legs, ...rigOf(c).bones.map((b) => angles[b.id])]) assert.ok(Number.isFinite(v), `${id} ${mid} tick ${f.actionTick}: ${v}`);
      }
    }
  }
});
test('every move is in its key pose on the first active tick, whatever it starts from', () => {
  for (const id of Object.keys(ROSTER)) {
    const c = getChar(id), rig = rigOf(c);
    for (const [mid, m] of Object.entries(c.moves)) {
      if (m.rise || m.still) continue; // takes off on that tick: checked below; or has no active tick, and breathes
      const s = place(newFight({ chars: [id, 'babbo'] }), 300, 700), [f] = s.fighters, motion = createMotion();
      f.action = 'walkF'; motion.pose(s, f, c); s.tick += 3; motion.pose(s, f, c);
      Object.assign(f, { action: 'attack', moveId: mid, y: m.air ? 40 : 0 });
      let pose;
      for (f.actionTick = 0; f.actionTick <= m.startup; f.actionTick++) { s.tick += 1; pose = motion.pose(s, f, c); }
      assert.deepEqual(pose, lay(rig, rig.poses[m.pose], { floor: -f.y / (c.stats.h / 200) }), `${id} ${mid}`);
    }
  }
  const s = place(newFight(), 300, 700);
  const shots = film(s, [IN.SPECIAL | IN.UP, 0, 0, 0, 0, 0]);
  assert.equal(shots[5].at, 5); assert.deepEqual(shots[5].pose, POSES.uppercut);
});
test('no foot goes under the floor in a move, from the wind-up to the stance', () => {
  for (const id of ROSTER_ORDER.filter((id) => rigOf(getChar(id)).foot)) {
    const c = getChar(id), k = c.stats.h / 200;
    for (const [mid, m] of Object.entries(c.moves)) {
      const s = place(newFight({ chars: [id, 'gesu'] }), 300, 800), [f] = s.fighters, motion = createMotion();
      motion.pose(s, f, c);
      Object.assign(f, { action: 'attack', moveId: mid, actionTick: 0, y: m.air ? 90 : 0 });
      for (let i = 0; i < 80; i++) {
        step(s, [0, 0]);
        const low = lowestFoot(motion.pose(s, f, c)) + f.y / k;
        assert.ok(low > -0.5, `${id} ${mid}, ${f.action} tick ${f.actionTick}: a foot at ${low.toFixed(1)}`);
      }
    }
  }
});
test('a heavy punch is wound up: the fist goes back before it goes forward', () => {
  const s = place(newFight(), 300, 700);
  const fist = film(s, [IN.HEAVY, ...Array(9).fill(0)]).map((k) => segsOf(k.pose).armF_l.x2);
  assert.ok(Math.min(...fist) < fist[0] - 3, `${fist}`);
  assert.ok(fist[9] > fist[0] + 30, `${fist}`); // and the sack before it
});
test('who turns round in a kick turns on one leg: the one that is up stays up, on the other side of him then', () => {
  const s = place(newFight({ chars: ['giuseppe', 'babbo'] }), 300, 700), shots = film(s, [IN.LOW_HEAVY, ...Array(40).fill(0)]).filter((k) => k.action === 'attack'), low = ({ pose }) => { const { footF, footB } = segsOf(pose), up = (x) => Math.min(...Object.values(soleOf(HUMANOID, x)).map((p) => p.y)); return pose.flip ? [up(footB), up(footF)] : [up(footF), up(footB)]; };
  const turns = shots.findIndex((k) => k.pose.flip), back = shots.findLastIndex((k) => k.pose.flip); assert.ok(turns > 3 && back > turns + 10);
  for (const i of [turns - 1, turns, back, back + 1]) { const [up, stands] = low(shots[i]); assert.ok(up > 10 && stands < 1, `tick ${i}: ${up}, ${stands}`); }
});
test('the foot on the floor does not slide in the walk, forward and back', () => {
  for (const chars of ROSTER_ORDER.filter((id) => rigOf(getChar(id)).foot).map((id) => [id, id === 'babbo' ? 'gesu' : 'babbo'])) {
    for (const dir of [IN.RIGHT, IN.LEFT]) {
      const s = place(newFight({ chars }), dir === IN.RIGHT ? 100 : 500, 850), k = getChar(chars[0]).stats.h / 200;
      const shots = film(s, Array(36).fill(dir)).slice(8);
      let slid = 0, n = 0;
      for (let i = 1; i < shots.length; i++) {
        const a = segsOf(shots[i - 1].pose, k), b = segsOf(shots[i].pose, k);
        for (const foot of ['footF', 'footB']) {
          const was = soleOf(HUMANOID, a[foot]).ball, is = soleOf(HUMANOID, b[foot]).ball;
          if (was.y > 0.01 || is.y > 0.01) continue;
          slid += Math.abs((shots[i].x + is.x) - (shots[i - 1].x + was.x)); n += 1;
        }
      }
      assert.ok(n >= 20, `${n} ticks on the floor`);
      assert.ok(slid / n < 2, `${chars[0]} slides ${slid / n} units per tick`);
    }
  }
});
test('the knees give on landing, then he stands again', () => {
  const s = place(newFight(), 300, 800);
  const shots = film(s, [IN.UP, ...Array(70).fill(0)]);
  const land = shots.findIndex((k, i) => i > 0 && shots[i - 1].y > 0 && k.y === 0);
  assert.ok(land > 0);
  assert.ok(shots[land + 2].pose.root.dy < POSES.idle.root.dy - 10, `${shots[land + 2].pose.root.dy}`);
  assert.ok(shots[land + 14].pose.root.dy > POSES.breath.root.dy - 1);
});
test('a new round is a cut: who lay on the floor stands, on the first frame', () => {
  const s = newFight(), [, f1] = s.fighters, c = getChar(f1.charId), motion = createMotion();
  f1.action = 'down'; motion.pose(s, f1, c); s.tick += 20; motion.pose(s, f1, c);
  s.round += 1; s.tick += 1; f1.action = 'idle'; f1.actionTick = 0;
  assert.deepEqual(motion.pose(s, f1, c), createMotion().pose(s, f1, c));
});
test('getting up: no foot, hand or tail in the floor on any tick, and he only goes up, for everyone', () => {
  const FIST = 7;
  for (const id of ROSTER_ORDER) {
    const c = getChar(id), rig = rigOf(c), s = place(newFight({ chars: [id, id === 'babbo' ? 'gesu' : 'babbo'] }), 400, 800), [f] = s.fighters, motion = createMotion(), seen = [];
    motion.pose(s, f, c); Object.assign(f, { action: 'knockdown', actionTick: 0, vy: 9, vx: -4, y: 1 });
    for (let i = 0, hip = -Infinity; i < 120 && !(f.action === 'idle' && f.actionTick > 3); i++) {
      step(s, [0, 0]);
      const segs = solve(rig, motion.pose(s, f, c)), where = `${id} ${f.action} tick ${f.actionTick}`;
      if (!['down', 'getup', 'idle'].includes(f.action)) continue;
      seen.push(f.action);
      for (const q of segs) {
        if (/^foot/.test(q.id)) { const { heel, ball } = soleOf(rig, q); assert.ok(Math.min(heel.y, ball.y) > -0.5, `${where}: ${q.id}, heel ${heel.y.toFixed(1)}, ball ${ball.y.toFixed(1)}`); }
        if (/^arm._l$/.test(q.id)) assert.ok(q.y2 - FIST > -1, `${where}: ${q.id} at ${(q.y2 - FIST).toFixed(1)}`);
        if (/^leg._u$/.test(q.id)) assert.ok(q.y2 > 7, `${where}: the knee of ${q.id} at ${q.y2.toFixed(1)}`);
        if (/^tail/.test(q.id)) assert.ok(q.y2 >= rig.bones.find((b) => b.id === q.id).width[1] / 2 - 0.01, `${where}: ${q.id} at ${q.y2.toFixed(1)}`);
      }
      if (f.action !== 'getup') continue;
      const now = segs.find((q) => q.id === 'torso').y1; assert.ok(now > hip - 0.5, `${where}: the hips go down, from ${hip.toFixed(1)} to ${now.toFixed(1)}`); hip = now;
    }
    assert.equal(seen.filter((a) => a === 'getup').length, RULES.GETUP_TICKS, id); assert.ok(seen.includes('idle'), id);
  }
});
test('a whole fight: joints fold the right way, standing fighters stand, the simulation is only read', () => {
  const cpu = ['inquisitore', 'parroco'];
  const s = newFight({ cpu, seed: 3 }), plain = newFight({ cpu, seed: 3 });
  const motion = createMotion();
  const standing = new Set(['idle', 'walkF', 'walkB', 'crouch', 'hitstun', 'blockstun', 'jumpsquat']);
  for (let i = 0; i < 1500; i++) {
    step(s, [cpuInput(s, 0), cpuInput(s, 1)]); step(plain, [cpuInput(plain, 0), cpuInput(plain, 1)]);
    for (const f of s.fighters) {
      const pose = motion.pose(s, f, getChar(f.charId)), where = `tick ${s.tick} ${f.charId} ${f.action} ${f.moveId}`;
      for (const b of HUMANOID.bones) {
        assert.ok(Number.isFinite(pose.angles[b.id]), where);
        if (b.bend) assert.ok(b.bend * (pose.angles[b.id] - pose.angles[b.parent]) >= -1e-9, `${where} ${b.id}`);
      }
      if (f.y === 0 && standing.has(f.action)) assert.ok(Math.abs(lowestFoot(pose)) < 0.2, `${where}: foot at ${lowestFoot(pose)}`);
    }
  }
  assert.equal(hashState(s), hashState(plain));
});

// La Madonna: a serpent has no feet to stand on, so what holds for the soles of the others holds for her tail
const HER = getChar('madonna'), K = HER.stats.h / 200, TAILS = rigOf(HER).bones.filter((b) => b.tail);
function herTail(s, f, motion) {
  const segs = solve(rigOf(HER), motion.pose(s, f, HER), K).filter((q) => q.id.startsWith('tail'));
  return segs.map((q, i) => ({ x: f.x + f.facing * q.x2, y: f.y + q.y2, girth: (TAILS[i].width[1] / 2) * K }));
}
test('the serpent: no part of her tail is ever in the floor, in any move, in a jump, in a walk', () => {
  const look = (what, chars, inputs, set) => {
    const s = place(newFight({ chars }), 300, 700), [f] = s.fighters, motion = createMotion();
    for (let i = 0; i < inputs.length; i++) {
      step(s, [inputs[i], 0]); if (set) set(s, f, i);
      for (const p of herTail(s, f, motion)) assert.ok(p.y >= p.girth - 0.01, `${what} tick ${i}: ${p.y}, ${p.girth} thick`);
    }
  };
  for (const [mid, m] of Object.entries(HER.moves)) {
    const n = m.startup + (m.active || 0) + m.recovery;
    look(mid, ['madonna', 'babbo'], Array(n + 10).fill(0), (s, f, i) => { if (i < n) Object.assign(f, { action: 'attack', moveId: mid, actionTick: i, y: m.air ? 60 : 0 }); });
  }
  for (const [what, bits] of [['jump', IN.UP], ['jump forward', IN.UP | IN.RIGHT], ['walk', IN.RIGHT], ['walk back', IN.LEFT], ['crouch', IN.DOWN]]) {
    look(what, ['madonna', 'babbo'], [...Array(20).fill(bits), ...Array(50).fill(0)]);
  }
});
test('the serpent on something that is over the floor: her tail lies on it, and does not hang to the floor', () => {
  const s = newFight({ chars: ['madonna', 'babbo'] }), c = getChar('madonna'), low = (more) => Math.min(...solve(rigOf(c), createMotion().pose(s, { ...s.fighters[0], ...more }, c), c.stats.h / 200).filter(({ id }) => id.startsWith('tail')).flatMap(({ y1, y2 }) => [y1, y2]));
  assert.equal(low({ y: 40, on: 40 }), low({})); assert.ok(low({ y: 40 }) < low({}) - 20);
});
test('the serpent slithers: the column swings from side to side and nothing hops', () => {
  const s = place(newFight({ chars: ['madonna', 'babbo'] }), 200, 900), motion = createMotion(), [f] = s.fighters, knee = [];
  let last = null;
  for (let i = 0; i < 60; i++) {
    step(s, [IN.RIGHT, 0]);
    const tail = herTail(s, f, motion).map((p) => ({ x: p.x - f.x, y: p.y }));
    if (i > 10) {
      knee.push(tail[1].x);
      tail.forEach((p, j) => { const d = Math.hypot(p.x - last[j].x, p.y - last[j].y); assert.ok(d < 8, `tick ${i}: bone ${j + 1} moves ${d}`); });
    }
    last = tail;
  }
  assert.ok(Math.max(...knee) - Math.min(...knee) > 5, `${knee}`);
});
