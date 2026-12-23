import test from 'node:test';
import assert from 'node:assert/strict';
import { computeView, rounded, worldToScreen } from '../../src/render/view.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} vs ${b}`);

test('computeView', () => {
  let v = computeView(960, 540);
  near(v.scale, 1); near(v.offX, 0); near(v.offY, 0);
  v = computeView(844, 390);
  near(v.scale, 0.7222); near(v.offX, 75.33); near(v.offY, 0);
  v = computeView(800, 600);
  near(v.scale, 0.8333); near(v.offY, 75);
});
test('worldToScreen puts y = 0 on the floor line', () => {
  const p = worldToScreen(computeView(960, 540), 100, 0);
  assert.equal(p.sx, 100); assert.equal(p.sy, 440);
});

// The page opens on iOS 15, which has no roundRect: the commands, which every phone sees before its first fight, threw there. No canvas of the tests has it either (helpers).
test('a rectangle with round corners is made of what every canvas has', () => {
  const path = [], ctx = new Proxy({}, { get: (_, k) => (k === 'roundRect' ? undefined : (...a) => path.push([k, ...a])) });
  rounded(ctx, 10, 20, 100, 40, 20);
  assert.deepEqual(path, [['beginPath'], ['moveTo', 30, 20], ['arcTo', 110, 20, 110, 60, 20], ['arcTo', 110, 60, 10, 60, 20], ['arcTo', 10, 60, 10, 20, 20], ['arcTo', 10, 20, 110, 20, 20], ['closePath']]);
});
