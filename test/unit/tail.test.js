import test from 'node:test';
import assert from 'node:assert/strict';
import { SERPENT } from '../../src/data/rigs/serpent.js';
import { TAIL } from '../../src/data/rigs/serpent-poses.js';
import { getChar } from '../../src/data/roster.js';
import { solve } from '../../src/render/rig.js';
import { girthAt, layTail, tailOf } from '../../src/render/tail.js';

const BONES = tailOf(SERPENT), LENGTH = BONES.reduce((sum, b) => sum + b.len, 0), IDLE = SERPENT.poses.idle;
const AIR = new Set(['jair', 'jairH', 'fall']), K = getChar('madonna').stats.h / 200;
const tailIn = (pose, floor = 0) => solve(SERPENT, layTail(SERPENT, pose, floor)).filter((s) => s.id.startsWith('tail'));
const coil = (h, sway = 0) => ({ ...IDLE, root: { dx: 0, dy: h - SERPENT.root.y }, tail: { mode: 'coil', sway } });
const ends = (segs) => segs.map((s) => ({ x: s.x2, y: s.y2 }));
const girth = BONES.map((_, i) => girthAt(BONES, (i + 1) * BONES[0].len)); // at the end of each bone
// where the bones go in space, not on the picture: [x, y, z] of each
function ways(pose, floor = 0) {
  const at = layTail(SERPENT, pose, floor).tail.at.map(([x, y, z]) => [x, y - TAIL.tilt * z, z]);
  return BONES.map((_, i) => at[i + 1].map((v, k) => v - at[i][k]));
}

test('fourteen bones, the tail in one chain from the hip', () => {
  assert.equal(SERPENT.bones.length, 14);
  BONES.forEach((b, i) => assert.equal(b.parent, i ? BONES[i - 1].id : 'root'));
});
test('the tail rests on the floor and is never in it, whatever she does and however high she is', () => {
  for (const [name, pose] of Object.entries(SERPENT.poses)) for (let up = 0; up <= 200; up += 5) {
    ends(tailIn(pose, -up / K)).forEach((p, i) => assert.ok(p.y + up / K > girth[i] - 0.01, `${name} at ${up}: bone ${i + 1} at ${p.y + up / K}`));
  }
  for (const sway of [-1, 0, 1]) for (let h = 0; h <= 300; h++) ends(tailIn(coil(h, sway))).forEach((p, i) => assert.ok(p.y > girth[i] - 0.01, `hip at ${h}: ${p.y}`));
});
test('on the ground some of it lies there: she does not hover', () => {
  for (const [name, pose] of Object.entries(SERPENT.poses)) {
    if (AIR.has(name) || name === 'tailUp') continue; // on her hands
    const over = Math.min(...layTail(SERPENT, pose).tail.at.slice(1).map(([, y, z], i) => y - TAIL.tilt * z - girth[i]));
    assert.ok(over < 2.5, `${name}: ${over} over the floor`);
  }
});
test('she stands on her coil: its end lies on the floor, and behind her it takes little room', () => {
  for (let h = 85; h <= 150; h++) {
    const at = ends(tailIn(coil(h)));
    // on the floor: its middle as high as it is thick, and more on the far side of the ring
    for (const i of [6, 7]) assert.ok(at[i].y <= girth[i] + 2 * 34 * TAIL.tilt + 2, `hip at ${h}: bone ${i + 1} ends at ${at[i].y}`);
    for (const p of at) assert.ok(p.x > -65, `hip at ${h}: ${p.x}`); // at the wall she must not leave the stage
  }
});
test('no joint is bent so much that the tail folds on itself, thick as it is there', () => {
  const most = BONES.map((b) => 2 * Math.atan(b.len / b.width[0])); // more, and the two sides of the corner meet
  for (const [name, pose] of Object.entries(SERPENT.poses)) {
    const d = ways(pose, AIR.has(name) || name.startsWith('jump') ? -40 : 0);
    for (let i = 1; i < d.length; i++) {
      const [a, b] = [d[i - 1], d[i]], turn = Math.acos(Math.min(1, a.reduce((s, v, k) => s + v * b[k], 0) / (Math.hypot(...a) * Math.hypot(...b))));
      assert.ok(turn < most[i], `${name}: ${((turn * 180) / Math.PI).toFixed(0)} degrees at the start of bone ${i + 1}, of ${((most[i] * 180) / Math.PI).toFixed(0)}`);
    }
  }
});
test('higher than the tail is long, it hangs', () => {
  for (let h = LENGTH + 1; h <= LENGTH + 80; h++) {
    for (const s of tailIn(coil(h))) {
      const off = (Math.atan2(Math.abs(s.x2 - s.x1), s.y1 - s.y2) * 180) / Math.PI;
      assert.ok(off < 25, `hip at ${h}: ${s.id} is ${off} degrees off`);
    }
  }
});
test('nothing jumps while she rises and sinks', () => {
  for (const sway of [-1, 0, 1]) {
    for (let h = 20; h < 300; h++) {
      const a = ends(tailIn(coil(h, sway))), b = ends(tailIn(coil(h + 1, sway)));
      a.forEach((p, i) => { const d = Math.hypot(b[i].x - p.x, b[i].y - p.y); assert.ok(d < 12, `hip at ${h}: bone ${i + 1} moves ${d}`); });
    }
  }
});
test('in the air the floor is what counts, not the feet line', () => {
  const up = 60, a = ends(tailIn(IDLE, -up)), b = ends(tailIn({ ...IDLE, root: { dx: IDLE.root.dx, dy: IDLE.root.dy + up } }));
  a.forEach((p, i) => { assert.ok(Math.abs(p.x - b[i].x) < 1e-6 && Math.abs(p.y + up - b[i].y) < 1e-6); });
});
test('laid once or twice, it lies the same', () => {
  for (const [name, pose] of Object.entries(SERPENT.poses)) for (const floor of [0, -40]) {
    const once = layTail(SERPENT, pose, floor), twice = layTail(SERPENT, once, floor);
    BONES.forEach(({ id }) => {
      assert.ok(Math.abs(once.angles[id] - twice.angles[id]) < 1e-6 || once.short[id] < 1e-6, `${name} ${id}`);
      assert.ok(Math.abs(once.short[id] - twice.short[id]) < 1e-6, `${name} ${id}`);
    });
  }
});
test('wrap: from the floor, across the front of who stands there, and round behind him', () => {
  const { squeeze } = SERPENT.poses, x = squeeze.tail.at[0], { at } = layTail(SERPENT, squeeze).tail;
  const near = at.findIndex(([, , z]) => z < -10), far = at.findLastIndex(([, , z]) => z > 10);
  assert.ok(near > 0 && far > near, `${at}`);
  assert.ok(Math.max(...at.map((p) => p[0])) > x + 25, `${at}`);
});
test('lying down, all of it is on the floor', () => {
  for (const { at } of [SERPENT.poses.down, SERPENT.poses.dead].map((p) => layTail(SERPENT, p).tail)) {
    at.slice(1).forEach(([, y, z], i) => assert.ok(Math.abs(y - TAIL.tilt * z - girth[i]) < 4, `bone ${i + 1}: ${y}`));
  }
});
test('a bone is never seen longer than it is, and never turns more than half round from the one before', () => {
  for (let h = 20; h <= 300; h += 7) {
    const { angles, short } = layTail(SERPENT, coil(h));
    BONES.forEach((b, i) => {
      assert.ok(short[b.id] > 0 && short[b.id] <= 1 + 1e-9, `${b.id} ${short[b.id]}`);
      if (i) assert.ok(Math.abs(angles[b.id] - angles[BONES[i - 1].id]) <= 180);
    });
  }
});
