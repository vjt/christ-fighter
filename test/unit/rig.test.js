import test from 'node:test';
import assert from 'node:assert/strict';
import { HUMANOID } from '../../src/data/rigs/humanoid.js';
import { RIGS, rigOf } from '../../src/data/rigs/index.js';
import { getChar } from '../../src/data/roster.js';
import { solve, soleOf } from '../../src/render/rig.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
const pose = (angles, turn = { arms: 0, legs: 0 }) => ({ root: { dx: 0, dy: 0 }, turn, angles });

test('torso up: the segment is (0,100)-(0,170); an upper arm at 0 goes forward from there', () => {
  const angles = Object.fromEntries(HUMANOID.bones.map((b) => [b.id, 0]));
  angles.torso = 90;
  const segs = solve(HUMANOID, pose(angles));
  const torso = segs.find((s) => s.id === 'torso'), arm = segs.find((s) => s.id === 'armF_u');
  near(torso.x1, 0); near(torso.y1, 100); near(torso.x2, 0); near(torso.y2, 170);
  const [along, across] = HUMANOID.bones.find((b) => b.id === 'armF_u').at;
  near(arm.x1, 0); near(arm.y1, 170 + along); near(arm.x2, 30); near(arm.y2, 170 + along); // side on: at the spine
  const open = solve(HUMANOID, pose(angles, { arms: 1, legs: 1 })).find((s) => s.id === 'armF_u');
  assert.ok(across < 0); near(open.x1, across); near(open.y1, 170 + along); // chest open: behind it
});
test('the joints turn with the torso', () => {
  const angles = Object.fromEntries(HUMANOID.bones.map((b) => [b.id, 0]));
  angles.torso = 180; // on his back, head to the left: across the torso is up
  const segs = solve(HUMANOID, pose(angles, { arms: 1, legs: 1 })), leg = segs.find((s) => s.id === 'legB_u');
  near(leg.x1, 0); near(leg.y1, 100 + HUMANOID.bones.find((b) => b.id === 'legB_u').at[1]);
});
test('the sole of a flat foot: heel, ankle and ball on one line, at any size', () => {
  const { ankle, ball, heel } = HUMANOID.foot;
  for (const k of [1, 1.05]) {
    const s = soleOf(HUMANOID, { id: 'footF', x1: 10 * k, y1: ankle * k, x2: (10 + ball) * k, y2: 0 });
    near(s.under.x, 10 * k); near(s.under.y, 0); near(s.heel.x, (10 - heel) * k); near(s.heel.y, 0); near(s.ball.x, (10 + ball) * k);
  }
});
test('scale multiplies every coordinate', () => {
  const angles = Object.fromEntries(HUMANOID.bones.map((b) => [b.id, 30]));
  const a = solve(HUMANOID, pose(angles), 1), b = solve(HUMANOID, pose(angles), 1.05);
  a.forEach((s, i) => { near(b[i].x1, s.x1 * 1.05); near(b[i].y2, s.y2 * 1.05); });
});
test('every bone id appears once, and a child starts where its parent ends', () => {
  const ids = HUMANOID.bones.map((b) => b.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids.length, 12);
  const angles = Object.fromEntries(ids.map((id, i) => [id, i * 17]));
  const segs = Object.fromEntries(solve(HUMANOID, pose(angles)).map((s) => [s.id, s]));
  for (const b of HUMANOID.bones) {
    if (b.parent === 'root') { near(segs[b.id].x1, 0); near(segs[b.id].y1, 100); continue; }
    if (b.at) continue; // from a shoulder
    near(segs[b.id].x1, segs[b.parent].x2); near(segs[b.id].y1, segs[b.parent].y2);
  }
});
test('the skeleton comes from the character', () => { for (const id of ['babbo', 'gesu']) assert.equal(rigOf(getChar(id)), HUMANOID); });
for (const [id, rig] of Object.entries(RIGS)) {
  test(`${id}: every bone is drawn once`, () => {
    const bones = rig.bones.map((b) => b.id).sort();
    assert.equal(rig.id, id);
    assert.deepEqual([...rig.order.cutout].sort(), bones);
    assert.deepEqual([...rig.order.dummy, 'head'].sort(), bones); // the head of the mannequin goes with its torso
  });
}
