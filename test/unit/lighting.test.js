import test from 'node:test';
import assert from 'node:assert/strict';
import { HUMANOID } from '../../src/data/rigs/humanoid.js';
import { rigOf } from '../../src/data/rigs/index.js';
import { getChar, ROSTER, ROSTER_ORDER } from '../../src/data/roster.js';
import { bonesOf, girthOf } from '../../src/render/body.js';
import { castShadow, traceBody } from '../../src/render/lighting.js';
import { lay } from '../../src/render/rigs.js';
import { STAGE } from '../../src/sim/constants.js';

// a context that keeps the matrix and the path
function recorder() {
  const seen = { fills: 0, arcs: [], m: null };
  return { seen, ctx: { save() {}, restore() {}, beginPath() {}, moveTo() {}, closePath() {}, createLinearGradient: () => ({ addColorStop() {} }),
    transform: (...m) => { seen.m = m; }, arc: (...a) => seen.arcs.push(a), fill: (rule) => { seen.fills += 1; seen.rule = rule; } } };
}
const scene = { scale: 0.5, offX: 10, offY: 20 }, lamp = { x: 480, y: 200 };
const floor = scene.offY + STAGE.FLOOR_Y * scene.scale;
const put = ([a, b, c, d, e, f], x, y) => ({ x: a * x + c * y + e, y: b * x + d * y + f });

test('a shadow starts at the feet and falls away from the lantern, toward the camera', () => {
  for (const [x, sign] of [[200, -1], [480, 0], [800, 1]]) {
    const { ctx, seen } = recorder();
    castShadow(ctx, scene, lamp, x, () => {});
    const feet = put(seen.m, x, 0), head = put(seen.m, x, 200);
    assert.ok(Math.abs(feet.x - (scene.offX + x * scene.scale)) < 1e-9 && Math.abs(feet.y - floor) < 1e-9);
    assert.equal(Math.sign(Math.round((head.x - feet.x) * 1e6)), sign);
    assert.ok(head.y > feet.y);
  }
});
test('one fill for the whole body, one bar for each bone, all turned the same way', () => {
  for (const c of ROSTER_ORDER.map(getChar)) {
    const rig = rigOf(c);
    for (const facing of [1, -1]) {
      const { ctx, seen } = recorder(), pose = lay(rig, rig.poses.idle, { floor: 0 }), segs = bonesOf(c, pose, 1), girth = girthOf(c, pose, 1);
      castShadow(ctx, scene, lamp, 300, (g) => traceBody(g, { x: 300, y: 0, facing }, segs, girth));
      assert.equal(seen.fills, 1); assert.equal(seen.rule, 'nonzero');
      assert.equal(seen.arcs.length, 2 * rig.bones.length);
      for (const [, , r, from, to] of seen.arcs) assert.ok(r > 0 && to > from);
    }
  }
  assert.ok(girthOf(ROSTER.babbo, HUMANOID.poses.idle, 1).torso > girthOf(ROSTER.gesu, HUMANOID.poses.idle, 1).torso);
});
