import test from 'node:test';
import assert from 'node:assert/strict';
import { SERPENT } from '../../src/data/rigs/serpent.js';
import { getChar } from '../../src/data/roster.js';
import { bonesOf } from '../../src/render/body.js';
import { blend, blendPlanted } from '../../src/render/poses.js';
import { lay } from '../../src/render/rigs.js';
import { createSerpent } from '../../src/render/figures/solid/serpent.js';

// The tail of a model on the tail of the game (docs/model.md), without a file: twenty bones, shorter toward the tip, and how far the
// belly is under each joint and under the tip. Units of the rig.
const LENS = [...Array(10).fill(14), 12.6, 11.5, 10.5, 9.6, 8.8, 8, 7.1, 6.2, 5.4, 4.1], N = LENS.length;
const DEEP = [19, 20, 20, 20, 19, 17, 15.5, 14.5, 13.5, 12, 10.5, 9.6, 8.8, 8, 7.3, 6.7, 5.9, 5.2, 4.5, 4, 0];
const WHO = getChar('madonna'), IDS = Object.keys(SERPENT.poses), DEG = 180 / Math.PI, TINY = 1e-9;
const laid = (id) => lay(SERPENT, SERPENT.poses[id], { floor: 0 });

// As puppet.js asks: the hip and the way of the back come from the drawn trunk.
function shown(tail, pose, face = 1) {
  const t = bonesOf(WHO, pose, 1, 0).find((s) => s.id === 'torso'), l = Math.hypot(t.x2 - t.x1, t.y2 - t.y1);
  tail.lay(pose, face * t.x1, t.y1, face, (face * (t.x2 - t.x1)) / l, (t.y2 - t.y1) / l);
  return Array.from(tail.joints);
}
const bone = (Q, i) => [0, 1, 2].map((c) => Q[3 * i + 3 + c] - Q[3 * i + c]);
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.reduce((s, x, i) => s + x * b[i], 0) / Math.hypot(...a) / Math.hypot(...b)))) * DEG;
const bend = (Q) => Math.max(...LENS.slice(1).map((_, i) => angle(bone(Q, i), bone(Q, i + 1)))); // the most that a joint turns
function whole(Q, what) {
  for (let i = 0; i < N; i++) {
    assert.ok(Math.abs(Math.hypot(...bone(Q, i)) - LENS[i]) < TINY, `${what}: bone ${i + 1} is ${Math.hypot(...bone(Q, i))} long, not ${LENS[i]}`);
    assert.ok(Q[3 * i + 4] - DEEP[i + 1] > -TINY, `${what}: the skin under joint ${i + 2} is ${DEEP[i + 1] - Q[3 * i + 4]} in the floor`);
  }
}
// A way from one pose to another as motion.js goes it: she is shown in the first, then the game mixes from that pose; where both
// stand on the floor it settles what it mixed.
function* way(tail, a, b, steps = 10) {
  const from = laid(a), mix = SERPENT.poses[a].tail.free || SERPENT.poses[b].tail.free ? blend : blendPlanted;
  yield shown(tail, from);
  for (let k = 0; k <= steps; k++) yield shown(tail, lay(SERPENT, k === steps ? SERPENT.poses[b] : mix(SERPENT, from, SERPENT.poses[b], k / steps), { floor: 0 }));
}
const far = (A, B) => Math.max(...A.map((v, i) => Math.abs(v - B[i])));

test('the tail of a model in every pose: its bones are as long as they are, and none is in the floor', () => {
  const tail = createSerpent({ lens: LENS, deep: DEEP });
  for (const id of IDS) for (const face of [1, -1]) whole(shown(tail, laid(id), face), `${id} facing ${face}`);
});

test('facing the other way it is the same tail in a mirror', () => {
  const tail = createSerpent({ lens: LENS, deep: DEEP });
  for (const id of IDS) {
    const right = shown(tail, laid(id), 1), left = shown(tail, laid(id), -1);
    assert.ok(far(right, left.map((v, i) => (i % 3 ? v : -v))) < TINY, id);
  }
});

test('from every pose to every other: it begins and ends in them, and on the way no bone gets shorter or goes into the floor', () => {
  const tail = createSerpent({ lens: LENS, deep: DEEP }), held = Object.fromEntries(IDS.map((id) => [id, shown(tail, laid(id))]));
  for (const a of IDS) for (const b of IDS) {
    if (a === b) continue;
    const steps = [...way(tail, a, b)];
    assert.ok(far(steps[1], steps[0]) < TINY, `${a} to ${b}: the first step is not ${a}`);
    assert.ok(far(steps.at(-1), held[b]) < TINY, `${a} to ${b}: the last step is not ${b}`);
    steps.forEach((Q, k) => whole(Q, `${a} to ${b}, step ${k}`));
  }
});

test('from the crouch to the tail up, behind her and then ahead: no joint turns more than in the two poses', () => {
  const tail = createSerpent({ lens: LENS, deep: DEEP }), steps = [...way(tail, 'crouch', 'tailUp')];
  const most = Math.max(...steps.map(bend)), ends = Math.max(bend(steps[0]), bend(steps.at(-1)));
  assert.ok(most < ends + 1, `${most.toFixed(1)} degrees on the way, ${ends.toFixed(1)} in the poses`);
});

test('between a tail behind her and one ahead of her it goes round her on the far side: no joint turns more than in the two poses', () => {
  const tail = createSerpent({ lens: LENS, deep: DEEP });
  for (const [a, b] of [['idle', 'down'], ['squeeze', 'idle']]) {
    const steps = [...way(tail, a, b)], most = Math.max(...steps.map(bend)), ends = Math.max(bend(steps[0]), bend(steps.at(-1)));
    assert.ok(most < ends + 1, `${a} to ${b}: ${most.toFixed(1)} degrees on the way, ${ends.toFixed(1)} in the poses`);
    steps.forEach((Q, k) => assert.ok(Q[3 * N + 2] < TINY, `${a} to ${b}, step ${k}: the tip is ${Q[3 * N + 2]} toward the camera`));
  }
});

test('a way that begins in the middle of another begins where the tail is', () => {
  const tail = createSerpent({ lens: LENS, deep: DEEP });
  for (const [a, b, c] of [['idle', 'tailWhip', 'crouch'], ['squeeze', 'idle', 'tailJab'], ['down', 'getup', 'squeeze']]) {
    const mid = lay(SERPENT, blendPlanted(SERPENT, laid(a), SERPENT.poses[b], 0.5), { floor: 0 }), was = shown(tail, mid);
    assert.ok(far(shown(tail, lay(SERPENT, blendPlanted(SERPENT, mid, SERPENT.poses[c], 0), { floor: 0 })), was) < TINY, `${a} to ${b}, half way, then to ${c}`);
  }
});

test('the turns of the bones give the joints back', () => {
  const tail = createSerpent({ lens: LENS, deep: DEEP }), out = new Float64Array(4 * N);
  const times = ([a, b, c, d], [x, y, z, w]) => [d * x + a * w + b * z - c * y, d * y - a * z + b * w + c * x, d * z + a * y - b * x + c * w, d * w - a * x - b * y - c * z];
  const down = ([x, y, z, w]) => [-2 * (x * y - z * w), -(1 - 2 * (x * x + z * z)), -2 * (y * z + x * w)]; // where a bone points: -y of the file, turned
  for (const id of IDS) {
    const Q = shown(tail, laid(id)); let q = [0, 0, 0, 1];
    tail.turn(...q, out);
    for (let i = 0; i < N; i++) {
      q = times(q, [...out.subarray(4 * i, 4 * i + 4)]);
      assert.ok(angle(down(q), bone(Q, i)) < 1e-4, `${id}: bone ${i + 1} is ${angle(down(q), bone(Q, i))} degrees off`);
    }
  }
});
