import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlood } from '../../src/render/blood.js';
import { computeView } from '../../src/render/view.js';
import { STAGE } from '../../src/sim/constants.js';

const view = computeView(960, 540);
globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) }) };
// What is painted in a tick: the calls, by name.
function paint(blood, tick) {
  const calls = [], ctx = new Proxy({}, { get: (_, k) => (...a) => calls.push([k, ...a]), set: () => true });
  blood.drawFloor(ctx, view, tick); const floor = calls.splice(0); blood.drawAir(ctx, view, tick);
  return { floor: floor.filter(([k]) => k === 'drawImage'), air: calls.filter(([k]) => k === 'arc'), calls: floor.length + calls.length };
}
const HIT = { x: 400, y: 130, dir: 1 }, STRONG = { count: 12, force: 10 };

test('every drop flies, falls on the floor near the feet, and dries there', () => {
  const blood = createBlood(); blood.spray(1000, HIT, STRONG);
  assert.equal(paint(blood, 1000).air.length, 12);
  let last = 0;
  for (let t = 1000; blood.count; t++) {
    blood.tidy(t); const { floor, air } = paint(blood, t);
    assert.equal(floor.length + air.length, blood.count, 'in the air or on the floor');
    for (const [, x, y] of air) assert.ok(x >= view.offX + 400 * view.scale && y <= view.offY + (STAGE.FLOOR_Y + 15) * view.scale, `${x} ${y}`);
    for (const [, , x, y, w, h] of floor) { const at = (y + h / 2 - view.offY) / view.scale - STAGE.FLOOR_Y; assert.ok(at >= -0.01 && at <= 14 && w > 0, `${at}`); assert.ok((x + w / 2 - view.offX) / view.scale < 640); }
    if (air.length) last = t; assert.ok(t < 1400);
  }
  assert.ok(last - 1000 < 60, `the last one is down after ${last - 1000} ticks`);
});
test('to the side of the blow, on both sides alike', () => {
  const xs = (dir) => { const blood = createBlood(); blood.spray(50, { x: 400, y: 130, dir }, STRONG); return paint(blood, 60).air.map(([, x]) => Math.round(x - view.offX - 400 * view.scale)); };
  assert.ok(xs(1).every((x) => x > 0)); assert.deepEqual(xs(-1).map((x) => -x), xs(1));
});
test('who asked for less motion sees the stains and nothing that flies', () => {
  const blood = createBlood({ calm: () => true }); blood.spray(0, HIT, STRONG);
  assert.deepEqual([paint(blood, 5).air.length, paint(blood, 5).floor.length], [0, 0]); assert.equal(paint(blood, 100).floor.length, 12);
});
test('however much is spilt, a frame asks the canvas for little', () => {
  const blood = createBlood(); let most = 0;
  for (let t = 0; t < 600; t++) { blood.spray(t, HIT, STRONG); blood.tidy(t); assert.ok(blood.count <= 60); most = Math.max(most, paint(blood, t).calls); }
  assert.ok(most <= 200, `${most}`);
});
test('what is to come later is not seen before', () => {
  const blood = createBlood(); blood.spray(0, HIT, { ...STRONG, wait: 20 });
  assert.equal(paint(blood, 19).calls, 0); assert.equal(paint(blood, 20).air.length, 12);
});
test('for the bodies in 3D: as many drops, longer the faster they go, one in three a round speck, a fainter edge', () => {
  const tails = (longDrops, tick) => { // [how long, how wide] each is, in units; a speck is as long as it is wide
    const blood = createBlood({ longDrops }), all = []; let from = null; blood.spray(0, HIT, STRONG);
    const ctx = new Proxy({}, { get: (_, k) => (...a) => { if (k === 'moveTo') from = a; if (k === 'arc') all.push(a[3] === 0 ? [2 * a[2], 2 * a[2]] : [Math.hypot(a[0] - from[0], a[1] - from[1]) + a[2], 2 * a[2]]); }, set: () => true });
    blood.drawAir(ctx, view, tick); return all;
  };
  const long = tails(true, 6), hard = tails(false, 6), mean = (all) => all.reduce((s, [l, w]) => s + l / w, 0) / all.length;
  assert.equal(long.length, 12); assert.equal(long.filter(([l, w]) => l === w).length, 4);
  assert.ok(mean(long) > 1.3 * mean(hard), `${mean(long)} ${mean(hard)}`);
});
