import test from 'node:test';
import assert from 'node:assert/strict';
import { cpuInput } from '../../src/ai/cpu.js';
import { IN, STAGE } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { createCamera, floorShift } from '../../src/render/camera.js';
import { newFight, place } from '../helpers/sim.js';

const DESKTOP = [1280, 720], PHONE = [844, 390], SMALL = [568, 320];
const camera = (size, more) => { const c = createCamera(more); c.resize(...size); return c; };
const settle = (c, s, n = 200) => { for (let i = 0; i < n; i++) c.tick(s); return c; };
const apart = (d, mid = 800) => place(newFight({ chars: ['babbo', 'babbo'] }), mid - d / 2, mid + d / 2);
// Where a point of the stage is on the screen, and how far, in units, each of the two is from the nearer side of it.
const at = (c, x, y = 0) => { const v = c.view(); return [v.offX + x * v.scale, v.offY + (STAGE.FLOOR_Y - y) * v.scale]; };
const margin = (c, s, w) => Math.min(...s.fighters.map((f) => { const [x] = at(c, f.x); return Math.min(x, w - x) / c.view().scale; }));

test('the line of the fighters never moves; behind it things follow the camera, before it they go the other way', () => {
  assert.equal(floorShift(30, STAGE.FLOOR_Y), 0); const behind = floorShift(30, STAGE.FLOOR_Y - 44);
  assert.ok(behind > 0 && behind < 30 && floorShift(30, STAGE.FLOOR_Y + 60) < 0);
});
test('the size goes by the distance: full up to 350, then straight down to 0.75 at the limit, on every screen', () => {
  for (const size of [DESKTOP, PHONE, SMALL]) for (const [d, wants] of [[100, 1], [350, 1], [750, 0.875], [1150, 0.75]]) assert.ok(Math.abs(settle(camera(size), apart(d)).zoom - wants) < 1e-6, `${size} ${d}`);
  assert.ok(Math.abs(settle(camera(PHONE, { far: 0.85 }), apart(1150)).zoom - 0.85) < 1e-6);
});
test('it eases, a new fight starts in place, and a jump changes nothing', () => {
  const s = apart(200), c = camera(DESKTOP); c.tick(s); assert.equal(c.zoom, 1); assert.equal(c.x, 800);
  place(s, 400, 1000); let last = c.zoom;
  for (let i = 0; i < 40; i++) { c.tick(s); assert.ok(c.zoom < last && last - c.zoom < 0.02 && c.x < 800); last = c.zoom; }
  place(s, 700, 900); c.cut(); c.tick(s); assert.equal(c.zoom, 1); assert.equal(c.x, 800);
  const before = c.view(); s.fighters[0].y = 180; c.tick(s); assert.deepEqual(c.view(), before);
  assert.ok(at(c, 700, 385)[1] > 0, 'the highest head is in the picture');
});
test('the frame rate does not matter, a new round starts in place, and it goes where the two are shown', () => {
  const s = apart(300), one = camera(DESKTOP), two = camera(DESKTOP); one.follow(s); two.follow(s); place(s, 300, 1300);
  for (let i = 0; i < 12; i++) { s.tick += 1; one.follow(s); if (i % 3 === 2) two.follow(s); }
  const same = (a, b) => Object.keys(a).forEach((k) => assert.ok(Math.abs(a[k] - b[k]) < 1e-9, k));
  same(one.view(), two.view()); const held = one.view(); same(one.follow(s), held); // the match stands still, and so does it
  s.round += 1; place(s, 700, 900); one.follow(s); assert.deepEqual([one.zoom, one.x], [1, 800]);
  s.round += 1; one.follow(s, [{ x: 900 }, { x: 1100 }]); assert.equal(one.x, 1000);
});
test('the line of the floor stays where it is, and the camera stops at the ends of the stage', () => {
  for (const size of [DESKTOP, PHONE, SMALL]) {
    const lines = [100, 600, 1150].map((d) => at(settle(camera(size), apart(d)), 800)[1]);
    for (const y of lines) assert.ok(Math.abs(y - lines[0]) < 1e-9);
    const left = settle(camera(size), place(apart(0), STAGE.WALL_L, 200)), right = settle(camera(size), place(apart(0), 1400, STAGE.WALL_R));
    assert.deepEqual([left.x, right.x], [480, 1120]);
  }
});
test('calm: one size that holds both at any distance, and only the pan', () => {
  for (const [size, wants] of [[DESKTOP, 0.75], [PHONE, 0.91]]) {
    const c = camera(size, { calm: () => true }), s = apart(100); c.tick(s); assert.ok(Math.abs(c.zoom - wants) < 0.005, `${c.zoom}`);
    const { zoom } = c; settle(c, place(s, 50, 1200)); assert.equal(c.zoom, zoom); assert.ok(margin(c, s, size[0]) >= 50 - 1e-9);
  }
});
test('in real fights, also of two who run away from each other, both are always well inside the picture', () => {
  for (const calm of [false, true]) for (const size of [DESKTOP, PHONE]) for (const chars of [['babbo', 'babbo'], ['asinello', 'gesu']]) {
    const s = newFight({ chars, cpu: ['parroco', 'parroco'] }), c = camera(size, { calm: () => calm }); let small = 1;
    for (let t = 0; t < 3000; t++) {
      for (const f of s.fighters) f.hp = Math.max(f.hp, 300);
      s.timer = 3600; const [f, o] = s.fighters, run = t % 600 < 200, out = f.x < o.x ? [IN.LEFT, IN.RIGHT] : [IN.RIGHT, IN.LEFT];
      step(s, run ? out : [cpuInput(s, 0), cpuInput(s, 1)]); c.tick(s); small = Math.min(small, c.zoom);
      const wall = Math.min(...s.fighters.map((x) => Math.min(x.x, STAGE.W - x.x)));
      assert.ok(margin(c, s, size[0]) >= Math.min(65, wall) - 1e-6, `${size} ${chars} tick ${t}: ${margin(c, s, size[0])}`);
      assert.ok(Math.abs(f.x - o.x) <= STAGE.APART);
    }
    if (!calm) assert.ok(small < 0.8, `they went far: ${small}`);
  }
});
