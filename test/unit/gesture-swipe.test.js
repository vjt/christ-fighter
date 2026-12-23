import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { createGestures } from '../../src/input/gesture.js';
import { computeLayout } from '../../src/input/touch-layout.js';

const L = computeLayout({ w: 844, h: 390 });
const mk = () => createGestures(() => L);
const B = L.buttons;
const EX = 620, EY = 200; // empty area on the right

test('every attack button fires on down, with its own bit', () => {
  for (const [k, bit] of [['light', IN.LIGHT], ['heavy', IN.HEAVY], ['lowLight', IN.LOW_LIGHT], ['lowHeavy', IN.LOW_HEAVY]]) {
    const g = mk();
    g.down(1, B[k].cx, B[k].cy, 0);
    assert.equal(g.poll(1).pulses, bit, k);
    assert.equal(g.view().pressed[k], true);
  }
});
test('a tap in the empty area does nothing', () => {
  const g = mk();
  g.down(1, EX, EY, 0); g.up(1, 50);
  assert.equal(g.poll(51).pulses, 0);
});
test('swipes from the empty area', () => {
  for (const [dx, dy, bit] of [[0, -40, IN.SW_UP], [0, 40, IN.SW_DOWN], [-40, 0, IN.SW_LEFT], [40, 0, IN.SW_RIGHT]]) {
    const g = mk();
    g.down(1, EX, EY, 0); g.move(1, EX + dx, EY + dy, 40);
    assert.equal(g.poll(41).pulses, IN.SPECIAL | bit);
  }
});
test('swipe from a button: the press and the special', () => {
  for (const k of ['light', 'heavy', 'lowLight', 'lowHeavy']) {
    const g = mk();
    g.down(1, B[k].cx, B[k].cy, 0); g.poll(1);
    g.move(1, B[k].cx + 40, B[k].cy, 50);
    assert.equal(g.poll(51).pulses, IN.SPECIAL | IN.SW_RIGHT, k);
  }
});
test('a slow drag does nothing', () => {
  const g = mk();
  g.down(1, EX, EY, 0); g.move(1, EX + 40, EY, 400);
  assert.equal(g.poll(401).pulses, 0);
});
test('a small wobble is not a swipe', () => {
  const g = mk();
  g.down(1, B.lowLight.cx, B.lowLight.cy, 0); g.poll(1); g.move(1, B.lowLight.cx + 10, B.lowLight.cy, 30); g.up(1, 60);
  assert.equal(g.poll(61).pulses, 0);
});
test('a diagonal picks the dominant axis', () => {
  const g = mk();
  g.down(1, EX, EY, 0); g.move(1, EX + 30, EY - 35, 40);
  assert.equal(g.poll(41).pulses, IN.SPECIAL | IN.SW_UP);
});
test('one swipe per touch', () => {
  const g = mk();
  g.down(1, EX, EY, 0); g.move(1, EX + 40, EY, 40); g.poll(41);
  g.move(1, EX + 80, EY, 60);
  assert.equal(g.poll(61).pulses, 0);
});
test('a page that has moved under a finger is no swipe of the finger', () => {
  let l = L; const g = createGestures(() => l); g.down(1, EX, EY, 0); g.down(2, B.light.cx, B.light.cy, 0); g.poll(1);
  l = computeLayout({ w: 844, h: 340 }); g.move(1, EX, EY - 50, 60); g.move(2, B.light.cx, B.light.cy - 50, 60); assert.equal(g.poll(61).pulses, 0);
  g.down(3, EX, 180, 100); g.move(3, EX + 40, 180, 140); assert.equal(g.poll(141).pulses, IN.SPECIAL | IN.SW_RIGHT, 'the next one is');
});
test('the stick never swipes', () => {
  const g = mk();
  g.down(1, 100, 250, 0); g.move(1, 260, 250, 20); g.move(1, 100, 100, 40);
  assert.equal(g.poll(41).pulses, 0);
});
