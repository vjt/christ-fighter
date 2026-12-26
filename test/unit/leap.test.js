import test from 'node:test';
import assert from 'node:assert/strict';
import { rigOf } from '../../src/data/rigs/index.js';
import { getChar, ROSTER_ORDER } from '../../src/data/roster.js';
import { IN } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { createMotion } from '../../src/render/motion.js';
import '../../src/render/own/index.js';
import { lowestSole, solve } from '../../src/render/rig.js';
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
