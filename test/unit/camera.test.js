import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGE } from '../../src/sim/constants.js';
import { createCamera, floorShift, REACH } from '../../src/render/camera.js';
import { newFight, place } from '../helpers/sim.js';

test('the line of the fighters never moves; behind it things follow the camera, before it they go the other way', () => {
  assert.equal(floorShift(30, STAGE.FLOOR_Y), 0);
  assert.ok(floorShift(30, STAGE.FLOOR_Y - 44) > 0 && floorShift(30, STAGE.FLOOR_Y - 44) < 30);
  assert.ok(floorShift(30, STAGE.FLOOR_Y + 60) < 0);
});
test('the camera eases to the fighters, both ways the same, and never past its reach', () => {
  const go = (a, b) => {
    const s = place(newFight(), 420, 540), cam = createCamera();
    assert.equal(cam.look(s), 0);
    place(s, a, b);
    const seen = Array.from({ length: 90 }, () => { s.tick += 1; return cam.look(s); });
    assert.ok(Math.abs(seen[0]) < Math.abs(seen[20]) && Math.abs(seen[20]) < Math.abs(seen[89]), 'eases');
    return seen[89];
  };
  const right = go(STAGE.WALL_R, STAGE.WALL_R), left = go(STAGE.WALL_L, STAGE.WALL_L);
  assert.ok(right > 0.98 * REACH && right <= REACH, `${right}`);
  assert.ok(Math.abs(right + left) < 1e-9);
});
test('the frame rate does not matter, a new match starts in place, calm never moves', () => {
  const one = createCamera(), two = createCamera(), s = place(newFight(), 420, 540);
  one.look(s); two.look(s); place(s, 700, 860);
  s.tick += 1; one.look(s); s.tick += 1;
  assert.ok(Math.abs(one.look(s) - two.look(s)) < 1e-9);
  const t = place(newFight(), 700, 860);
  assert.equal(two.look(t), 30);
  place(t, 420, 540); t.round += 1; t.tick += 1;
  assert.equal(two.look(t), 0, 'a new round starts in place too');
  assert.equal(createCamera({ calm: () => true }).look(t), 0);
});
