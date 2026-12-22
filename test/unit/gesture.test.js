import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { createGestures } from '../../src/input/gesture.js';
import { computeLayout, hitTest, VIEWPORTS } from '../../src/input/touch-layout.js';
import { ringAt } from '../../src/render/hud.js';
import { computeView } from '../../src/render/view.js';

const L = computeLayout({ w: 844, h: 390 });
const mk = () => createGestures(() => L);
const B = L.buttons;
const C = L.stick.center; // the stick is fixed: thumb offsets are measured from here

test('stick walks and releases', () => {
  const g = mk();
  g.down(1, C.cx, C.cy, 0);
  assert.equal(g.poll(0).held, 0);
  g.move(1, C.cx + 50, C.cy, 16);
  assert.equal(g.poll(16).held, IN.RIGHT);
  g.move(1, C.cx - 50, C.cy, 32);
  assert.equal(g.poll(32).held, IN.LEFT);
  g.up(1, 48);
  assert.equal(g.poll(48).held, 0);
});
test('the ring is fixed: the landing point does not matter, the offset from the centre does', () => {
  const g = mk();
  g.down(1, C.cx + 60, C.cy, 0);
  assert.equal(g.poll(0).held, IN.RIGHT); // landing right of the centre already walks right
  g.move(1, C.cx + 300, C.cy, 16);
  assert.equal(g.view().stick.dx, L.stick.radius); // clamped to the ring
  g.move(1, C.cx - 60, C.cy, 32);
  assert.equal(g.poll(32).held, IN.LEFT);
});
test('the spot halfway between the two quick buttons is both of them at once, the throw, and between the two strong ones the Trasfigurazione; a swipe from there is still a special', () => {
  for (const v of VIEWPORTS) {
    const l = computeLayout(v), { light, lowLight, heavy, lowHeavy, super: p } = l.buttons;
    for (const [name, own, others, pulses, lit] of [['quick', [light, lowLight], [heavy, lowHeavy], IN.LIGHT | IN.LOW_LIGHT, [true, true, false, false]], ['strong', [heavy, lowHeavy], [light, lowLight], IN.HEAVY | IN.LOW_HEAVY, [false, false, true, true]]]) {
      const spot = l.buttons[name], g = createGestures(() => l), far = (b) => Math.hypot(b.cx - spot.cx, b.cy - spot.cy) - b.r - spot.r;
      for (const [dx, dy] of [[0, 0], [spot.r - 1, 0], [0, 1 - spot.r]]) assert.equal(hitTest(l, spot.cx + dx, spot.cy + dy), name, `${v.w}: ${dx},${dy}`);
      assert.ok(spot.r >= 14 && others.every((b) => far(b) >= 8) && p.y + p.h + 8 <= spot.cy - spot.r, `${v.w}`);
      for (const b of own) assert.ok(Math.abs(b.cy - spot.cy) > spot.r + 0.2 * b.r, `${v.w}: the middle of a button is that button`);
      g.down(2, spot.cx, spot.cy, 0); assert.equal(g.poll(0).pulses, pulses); const { pressed } = g.view(); assert.deepEqual([pressed.light, pressed.lowLight, pressed.heavy, pressed.lowHeavy], lit);
      g.move(2, spot.cx + l.D, spot.cy, 60); assert.equal(g.poll(60).pulses, IN.SPECIAL | IN.SW_RIGHT); g.up(2); assert.equal(g.view().pressed.light, false); assert.equal(g.view().pressed.heavy, false);
    }
  }
});
test('a button fires once per press', () => {
  const g = mk();
  g.down(2, B.light.cx, B.light.cy, 0);
  assert.equal(g.poll(0).pulses, IN.LIGHT);
  assert.equal(g.poll(16).pulses, 0);
  assert.equal(g.view().pressed.light, true);
  g.up(2, 100);
  assert.equal(g.view().pressed.light, false);
});
test('P3 stick and button together', () => {
  const g = mk();
  g.down(1, C.cx, C.cy, 0); g.move(1, C.cx + 50, C.cy, 5);
  g.down(2, B.light.cx, B.light.cy, 10);
  const r = g.poll(16);
  assert.equal(r.held, IN.RIGHT); assert.equal(r.pulses, IN.LIGHT);
});
test('two buttons between two polls give both bits', () => {
  const g = mk();
  g.down(2, B.light.cx, B.light.cy, 0);
  g.down(3, B.heavy.cx, B.heavy.cy, 1);
  assert.equal(g.poll(2).pulses, IN.LIGHT | IN.HEAVY);
});
test('roles never change', () => {
  const g = mk();
  g.down(1, C.cx, C.cy, 0);
  g.move(1, B.light.cx, B.light.cy, 10); // travels onto a button
  assert.equal(g.poll(10).pulses, 0);
  assert.equal(g.view().pressed.light, false);
  const h = mk();
  h.down(2, B.light.cx, B.light.cy, 0); h.poll(0);
  h.move(2, C.cx, C.cy, 10); // travels into the stick zone
  assert.equal(h.poll(10).held, 0);
  assert.equal(h.view().stick, null);
});
test('P4 cancel and releaseAll release everything', () => {
  const g = mk();
  g.down(1, C.cx, C.cy, 0); g.move(1, C.cx + 50, C.cy, 5);
  g.cancel(1);
  assert.equal(g.poll(6).held, 0);
  g.down(1, C.cx, C.cy, 10); g.move(1, C.cx + 50, C.cy, 11);
  g.down(2, B.heavy.cx, B.heavy.cy, 12);
  g.releaseAll();
  const r = g.poll(13);
  assert.equal(r.held, 0); assert.equal(r.pulses, 0);
  assert.deepEqual(g.view().pressed, { light: false, heavy: false, lowLight: false, lowHeavy: false, super: false });
});
test('extra fingers never take input away', () => {
  const g = mk();
  g.down(1, C.cx, C.cy, 0); g.move(1, C.cx + 50, C.cy, 5);
  g.down(3, 120, 200, 6);              // second finger in the stick zone
  g.down(4, 300, L.hud - 20, 7);       // above the HUD line
  g.down(5, L.swipeZone.x + 2, L.swipeZone.y + 2, 8); // empty swipe area
  g.move(3, 20, 200, 9);
  let r = g.poll(10);
  assert.equal(r.held, IN.RIGHT); assert.equal(r.pulses, 0);
  assert.deepEqual(g.view().pressed, { light: false, heavy: false, lowLight: false, lowHeavy: false, super: false });
  g.up(4, 11); g.up(5, 12); g.up(3, 13);
  assert.equal(g.poll(14).held, IN.RIGHT);
  // lifting the owner frees the stick while an inert finger is still down: it does not inherit
  const h = mk();
  h.down(1, C.cx, C.cy, 0); h.move(1, C.cx + 50, C.cy, 1);
  h.down(3, 120, 200, 2);
  h.up(1, 3);
  assert.equal(h.poll(4).held, 0);
  h.move(3, 200, 200, 5);
  assert.equal(h.poll(6).held, 0);
});
test('unknown ids are ignored', () => {
  const g = mk();
  g.move(99, 1, 1, 0); g.up(99, 0); g.cancel(99);
  assert.equal(g.poll(1).held, 0);
});
test('in the finisher every new finger is a press, on every screen: the ring, the stick, a button, the wall', () => {
  for (const v of VIEWPORTS) {
    const l = computeLayout(v), ring = ringAt(computeView(v.w, v.h)), g = createGestures(() => l), why = `${v.w}x${v.h}`;
    const { center: c } = l.stick, b = l.buttons.heavy, p = l.pause;
    const spots = { ring: [ring.x, ring.y], left: [ring.x - ring.r, ring.y], right: [ring.x + ring.r, ring.y], stick: [c.cx, c.cy], button: [b.cx, b.cy], corner: [v.w - 2, v.h - 2], swipe: [l.swipeZone.x + 2, l.swipeZone.y + 2] };
    assert.notEqual(hitTest(l, ...spots.ring), 'pause', why);
    g.down(1, ...spots.ring, 0); assert.equal(g.poll(0).pulses, 0, `${why}: in the fight the middle is nothing`); g.up(1, 1);
    g.setFinishMode(true);
    let id = 10;
    for (const [name, [x, y]] of Object.entries(spots)) {
      g.down(++id, x, y, 0); assert.deepEqual(g.poll(0), { held: 0, pulses: IN.LIGHT }, `${why} ${name}`);
      g.move(id, x + 200, y, 20); assert.deepEqual(g.poll(20), { held: 0, pulses: 0 }, `${why} ${name}: one press, no swipe, no stick`);
      g.up(id, 30);
    }
    g.down(++id, p.x + p.w / 2, p.y + p.h / 2, 0); assert.equal(g.poll(0).pulses, 0, `${why} pause`);
  }
});
test('a finger that was on the stick when the finisher starts is not a press', () => {
  const g = mk();
  g.down(1, C.cx, C.cy, 0); g.move(1, C.cx + 50, C.cy, 5); g.poll(5);
  g.setFinishMode(true);
  g.move(1, C.cx - 50, C.cy, 10); assert.equal(g.poll(10).pulses, 0);
  g.down(2, C.cx, C.cy + 20, 12); assert.equal(g.poll(12).pulses, IN.LIGHT);
  g.up(1, 14); g.up(2, 15); g.setFinishMode(false);
  g.down(3, C.cx + 50, C.cy, 20); assert.deepEqual(g.poll(20), { held: IN.RIGHT, pulses: 0 });
});
