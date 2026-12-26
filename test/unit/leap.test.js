import test from 'node:test';
import assert from 'node:assert/strict';
import { rigOf } from '../../src/data/rigs/index.js';
import { getChar, ROSTER_ORDER } from '../../src/data/roster.js';
import { IN } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { createMotion } from '../../src/render/motion.js';
import '../../src/render/own/index.js';
import { lowestSole, solve } from '../../src/render/rig.js';
import { lay } from '../../src/render/rigs.js';
import { newFight, place } from '../helpers/sim.js';

// How a jump is drawn, from the squat to where he stands again, for everyone
const DIRS = { forward: IN.RIGHT, back: IN.LEFT, spot: 0 };
// Fighter 0 jumps; `then(f, landed)` is what he presses from the way down on, `landed`: ticks since his feet are on the floor, -1 before. Every tick: his joints, in units of the stage from his feet line.
function jump(id, bits, then = () => 0) {
  const c = getChar(id), rig = rigOf(c), k = c.stats.h / 200, s = place(newFight({ chars: [id, id === 'babbo' ? 'gesu' : 'babbo'] }), 700, 1500), [f] = s.fighters, motion = createMotion(), shots = [];
  let landed = -1;
  const look = () => {
    const pose = motion.pose(s, f, c), segs = solve(rig, pose, k), at = Object.fromEntries(segs.map((q) => [q.id, [q.x2, q.y2]])), torso = segs.find((q) => q.id === 'torso');
    shots.push({ pose, at: { ...at, hips: [torso.x1, torso.y1] }, hips: torso.y1, low: rig.foot ? lowestSole(rig, segs) : null, action: f.action, tick: f.actionTick, y: f.y, vy: f.vy, landed });
  };
  look();
  for (let i = 0; i < 75; i++) {
    const was = f.y; step(s, [i === 0 ? IN.UP | bits : was > 0 && f.vy < -8 || landed >= 0 ? then(f, landed) : 0, 0]);
    if (landed >= 0) landed += 1; else if (was > 0 && f.y === 0) landed = 0;
    look();
  }
  return shots;
}
const flight = (shots) => shots.filter((k) => k.action === 'jump'), top = (shots) => flight(shots).reduce((a, b) => (Math.abs(b.vy) < Math.abs(a.vy) ? b : a)), after = (shots, n) => shots.find((k) => k.landed === n);

test('nothing jerks in a jump: no joint goes far in one tick, in the squat, off the floor, in the air or on landing', () => {
  for (const id of ROSTER_ORDER) for (const [name, bits] of Object.entries(DIRS)) {
    const shots = jump(id, bits); assert.ok(after(shots, 20), id);
    for (let i = 1; i < shots.length; i++) for (const [joint, [x, y]] of Object.entries(shots[i].at)) {
      const [px, py] = shots[i - 1].at[joint], far = Math.hypot(x - px, y - py);
      assert.ok(far < 30, `${id} ${name}, ${shots[i].action} tick ${shots[i].tick}: ${joint} goes ${far.toFixed(1)}`);
    }
  }
});
test('he leans to where he jumps, back too, most at the top, and not as he leaves the floor or comes back to it', () => {
  for (const id of ROSTER_ORDER) {
    const [forward, back, spot] = Object.values(DIRS).map((bits) => jump(id, bits)), trunk = (k) => k.pose.angles.torso; // 90: upright, less: forward
    assert.ok(trunk(top(spot)) - trunk(top(forward)) > 5, `${id} forward`); assert.ok(trunk(top(back)) - trunk(top(spot)) > 5, `${id} back`);
    for (const shots of [forward, back]) for (const at of [(l) => flight(l)[0], (l) => after(l, 0)]) assert.ok(Math.abs(trunk(at(shots)) - trunk(at(spot))) < 1, id);
  }
});
test('his legs are gathered at the top, and straight as he leaves the floor and as he lands', () => {
  for (const id of ROSTER_ORDER.filter((id) => rigOf(getChar(id)).foot)) {
    const shots = jump(id, 0), air = flight(shots), low = (k) => (k.low * 200) / getChar(id).stats.h; // over his feet line, on a body of 200
    assert.ok(low(top(shots)) > 8 && low(top(shots)) < 20, `${id}: ${low(top(shots))}`); // the box he is hit in begins at that line
    assert.ok(Math.abs(low(air[3])) < 5 && Math.abs(low(air.at(-1))) < 3, `${id}: ${low(air[3])}, ${low(air.at(-1))}`);
  }
});
test('the knees give on landing whatever he does next, and what he does is not late', () => {
  for (const id of ROSTER_ORDER) {
    const c = getChar(id), rig = rigOf(c), crouched = c.stats.jumpVy / 2;
    const down = (shots) => after(shots, 0).hips - Math.min(...[1, 2, 3, 4].map((n) => after(shots, n).hips));
    const plain = jump(id, 0), walks = jump(id, 0, () => IN.RIGHT), strikes = jump(id, 0, (f, landed) => (landed === 0 ? IN.LIGHT : 0));
    for (const shots of [plain, walks, strikes]) { assert.ok(down(shots) > crouched, `${id}: ${down(shots)}`); for (const k of shots) if (rig.foot && k.y === 0) assert.ok(k.low > -0.5, `${id}: ${k.low}`); }
    const { startup, pose } = c.moves.L1, out = strikes.find((k) => k.landed > 0 && k.action === 'attack' && k.tick === startup);
    assert.deepEqual(out.pose, lay(rig, rig.poses[pose], { floor: 0 }), id);
    assert.equal(walks.find((k) => k.landed >= 0 && k.action === 'walkF').landed, 1, id);
  }
});
test('who is heavier takes longer to come up again', () => {
  const ticks = (id) => { const shots = jump(id, 0).filter((k) => k.landed >= 0), low = shots.reduce((a, b) => (b.hips < a.hips ? b : a)); return low.landed; };
  assert.ok(ticks('gesu') < ticks('babbo') && ticks('gesu') < ticks('bue'), `${['gesu', 'babbo', 'bue'].map(ticks)}`);
});
test('out of a blow in the air he is on his feet on the tick he lands', () => {
  for (const id of ROSTER_ORDER.filter((id) => rigOf(getChar(id)).foot)) for (const bits of [IN.LIGHT, IN.HEAVY]) {
    const shots = jump(id, IN.RIGHT, (f, landed) => (landed < 0 ? bits : 0)); assert.ok(shots.some((k) => k.y > 0 && k.action === 'attack'), id);
    for (const k of shots) if (k.landed >= 0 && k.action === 'idle') assert.ok(Math.abs(k.low) < 0.2, `${id} ${k.landed} ticks after: ${k.low}`);
  }
});
test('out of a crouch, and again and again as he lands: every joint is somewhere, the feet are not in the floor, and nothing jerks', () => {
  for (const id of ROSTER_ORDER) for (const bits of Object.values(DIRS)) {
    const c = getChar(id), rig = rigOf(c), k = c.stats.h / 200, s = place(newFight({ chars: [id, id === 'babbo' ? 'gesu' : 'babbo'] }), 700, 1500), [f] = s.fighters, motion = createMotion(); let was = null;
    for (let i = 0; i < 150; i++) {
      step(s, [i < 20 ? IN.DOWN : i < 100 ? IN.UP | bits : i < 120 ? IN.DOWN : 0, 0]);
      const segs = solve(rig, motion.pose(s, f, c), k), where = `${id} ${f.action} tick ${f.actionTick}, ${i}`;
      for (const q of segs) assert.ok(Number.isFinite(q.x2) && Number.isFinite(q.y2), `${where}: ${q.id}`);
      if (rig.foot) assert.ok(lowestSole(rig, segs) + f.y > -0.5, where);
      if (was && i > 20 && i < 100) segs.forEach((q, n) => { const far = Math.hypot(q.x2 - was[n].x2, q.y2 - was[n].y2); assert.ok(far < 45, `${where}: ${q.id} goes ${far.toFixed(1)}`); });
      was = segs;
    }
  }
});
test('from the top of a jump into a blow in the air and back no arm goes more than half a turn: its angles are not written a whole turn away', () => {
  for (const id of ROSTER_ORDER) for (const mid of Object.values(getChar(id).commands.air)) {
    const { [getChar(id).moves[mid].pose]: blow, jumpTop } = rigOf(getChar(id)).poses;
    for (const arm of ['armF_u', 'armB_u']) assert.ok(Math.abs(blow.angles[arm] - jumpTop.angles[arm]) <= 180, `${id} ${mid} ${arm}: from ${jumpTop.angles[arm]} to ${blow.angles[arm]}`);
  }
});
