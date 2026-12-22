import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, STAGE } from '../../src/sim/constants.js';
import { guardHolds } from '../../src/sim/combat.js';
import { step } from '../../src/sim/step.js';
import { newFight, run, tap, place, HP, runCollect } from '../helpers/sim.js';

const setup = () => place(newFight(), 400, 480);

test('holding back blocks', () => {
  const s = setup(); const [, f1] = s.fighters;
  tap(s, IN.LIGHT, IN.RIGHT);
  const ev = runCollect(s, 4, 0, IN.RIGHT);
  assert.equal(f1.hp, HP(s, 1));
  assert.equal(f1.action, 'blockstun');
  assert.ok(ev.some((e) => e.type === 'hit' && e.blocked === true));
});
test('blockstun lasts 10 ticks after the hitstop', () => {
  const s = setup(); const [, f1] = s.fighters;
  tap(s, IN.LIGHT, IN.RIGHT); run(s, 4, 0, IN.RIGHT);
  run(s, 5, 0, IN.RIGHT); run(s, 10, 0, IN.RIGHT);
  assert.equal(f1.action, 'blockstun');
  run(s, 1, 0, IN.RIGHT);
  assert.notEqual(f1.action, 'blockstun');
});
test('the block pushes like a hit', () => {
  const s = setup(); const [, f1] = s.fighters;
  tap(s, IN.LIGHT, IN.RIGHT); run(s, 4, 0, IN.RIGHT);
  const x0 = f1.x;
  run(s, 15, 0, IN.RIGHT);
  assert.equal(f1.x, x0 + 15);
});
test('not holding back is a hit', () => {
  const s = setup();
  tap(s, IN.LIGHT); run(s, 4);
  assert.equal(s.fighters[1].hp, HP(s, 1) - 30);
});
test('guardHolds', () => {
  assert.equal(guardHolds('mid', false), true); assert.equal(guardHolds('mid', true), true);
  assert.equal(guardHolds('high', false), true); assert.equal(guardHolds('high', true), false);
  assert.equal(guardHolds('low', true), true); assert.equal(guardHolds('low', false), false);
});
test('nothing is blocked in the air', () => {
  const s = setup(); const [, f1] = s.fighters;
  tap(s, 0, IN.UP | IN.RIGHT); run(s, 3, 0, IN.RIGHT);
  assert.ok(f1.y > 0);
  tap(s, IN.LIGHT, IN.RIGHT);
  const ev = runCollect(s, 4, 0, IN.RIGHT);
  assert.ok(ev.some((e) => e.type === 'hit' && e.blocked === false), JSON.stringify(ev));
  assert.equal(f1.hp, HP(s, 1) - 30);
});
test('nothing is blocked while attacking', () => {
  const s = setup(); const [, f1] = s.fighters;
  tap(s, IN.LIGHT, 0); run(s, 2);
  tap(s, 0, IN.HEAVY | IN.RIGHT);
  run(s, 1, 0, IN.RIGHT);
  assert.equal(f1.hp, HP(s, 1) - 30);
});

// Distance opened by one L1 of `att`, from the contact to the end of the slide. `back`: what the defender holds.
function opened(att, x0, x1, back) {
  const s = place(newFight(), x0, x1), dist = () => Math.abs(s.fighters[0].x - s.fighters[1].x);
  const go = (n, press = 0) => (att === 0 ? run(s, n, press, back) : run(s, n, back, press));
  go(1, IN.LIGHT);
  while (!s.events.some((e) => e.type === 'hit')) { assert.ok(s.fighters[att].action === 'attack'); go(1); }
  const d0 = dist();
  go(5 + 6); // the hitstop, then the slide: 5 + 4 + 3 + 2 + 1
  return dist() - d0;
}
test('wall pushback: a strike opens the same distance at the wall and in the open', () => {
  assert.equal(opened(0, 400, 480, IN.RIGHT), 15);
  assert.equal(opened(0, STAGE.WALL_R - 80, STAGE.WALL_R, IN.RIGHT), 15, 'blocked at the right wall');
  assert.equal(opened(1, 50, 130, IN.LEFT), 15, 'blocked at the left wall');
  assert.equal(opened(0, 400, 480, 0), 15);
  assert.equal(opened(0, STAGE.WALL_R - 80, STAGE.WALL_R, 0), 15, 'hit at the wall');
  assert.equal(opened(0, 823, 903, 0), 15, 'the wall eats a part of the push');
});
test('wall pushback: a mashed L1 does not lock a guarding defender in the corner', () => {
  const s = place(newFight(), STAGE.WALL_R - 80, STAGE.WALL_R);
  let hits = 0;
  for (let i = 0; i < 600; i++) {
    step(s, [i % 4 ? 0 : IN.LIGHT, IN.RIGHT]);
    hits += s.events.filter((e) => e.type === 'hit').length;
  }
  assert.ok(hits <= 6, `${hits} blocked hits in 10 s`);
});
test('wall pushback: not for a projectile', () => {
  const s = place(newFight(), STAGE.WALL_R - 310, STAGE.WALL_R);
  tap(s, IN.SPECIAL, IN.RIGHT);
  const ev = runCollect(s, 90, 0, IN.RIGHT);
  assert.ok(ev.some((e) => e.type === 'hit' && e.blocked));
  assert.equal(s.fighters[0].x, STAGE.WALL_R - 310);
});

test('the guard is judged at the contact: down in time stops the sweep, up again stands him up', () => {
  const s = place(newFight(), 400, 490), [, d] = s.fighters, ev = [];
  tap(s, IN.LOW_LIGHT, IN.RIGHT);
  while (d.action !== 'blockstun') run(s, 1, 0, IN.RIGHT);
  tap(s, IN.LOW_HEAVY | IN.DOWN, IN.RIGHT);
  ev.push(...runCollect(s, 40, IN.DOWN, IN.RIGHT | IN.DOWN));
  assert.deepEqual(ev.filter((e) => e.type === 'hit').map((e) => [e.move, e.blocked]), [['cH', true]]);
  const t = place(newFight(), 400, 490), [, u] = t.fighters;
  tap(t, IN.LOW_LIGHT, IN.RIGHT | IN.DOWN);
  while (u.action !== 'blockstun') run(t, 1, 0, IN.RIGHT | IN.DOWN);
  assert.equal(u.crouching, true);
  while (t.hitstop) run(t, 1, 0, IN.RIGHT);
  run(t, 1, 0, IN.RIGHT); assert.deepEqual([u.action, u.crouching], ['blockstun', false]);
});
test('in blockstun he turns to who jumps over him, so that away is the other way', () => {
  const s = place(newFight(), 400, 490), [a, d] = s.fighters;
  tap(s, IN.LIGHT, IN.RIGHT);
  while (d.action !== 'blockstun') run(s, 1, 0, IN.RIGHT);
  while (s.hitstop) run(s, 1, 0, IN.RIGHT);
  Object.assign(a, { x: d.x + 120, action: 'idle', moveId: null, moveConnect: null });
  run(s, 1); assert.deepEqual([d.action, d.facing], ['blockstun', 1]);
});
