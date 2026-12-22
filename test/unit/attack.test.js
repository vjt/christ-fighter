import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { newFight, run, tap, place, HP, runCollect } from '../helpers/sim.js';

const near = () => place(newFight(), 400, 500);

test('light connects on the fifth step', () => {
  const s = near(); const [, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 3);
  assert.equal(f1.hp, HP(s, 1));
  const ev = runCollect(s, 1);
  assert.equal(f1.hp, HP(s, 1) - 30);
  assert.equal(f1.action, 'hitstun');
  assert.equal(s.hitstop, 5);
  assert.ok(ev.some((e) => e.type === 'hit' && e.attacker === 0 && e.defender === 1 &&
    e.move === 'L1' && e.damage === 30 && e.blocked === false));
});
test('hitstop freezes both', () => {
  const s = near(); const [f0, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 4);
  const at = f0.actionTick;
  run(s, 5);
  assert.equal(f0.actionTick, at); assert.equal(f1.x, 500);
});
test('hitstun and push', () => {
  const s = near(); const [, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 4); run(s, 5); run(s, 16);
  assert.equal(f1.action, 'hitstun'); assert.equal(f1.x, 515);
  run(s, 1);
  assert.equal(f1.action, 'idle');
});
test("attacker's recovery", () => {
  const s = near(); const [f0] = s.fighters;
  tap(s, IN.LIGHT); run(s, 19);
  assert.equal(f0.action, 'attack');
  run(s, 1);
  assert.equal(f0.action, 'idle');
});
test('whiff', () => {
  const s = place(newFight(), 300, 700); const [f0, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 14);
  assert.equal(f0.action, 'attack'); assert.equal(f1.hp, HP(s, 1));
  run(s, 1);
  assert.equal(f0.action, 'idle');
});
test('one hit per use', () => {
  const s = near();
  tap(s, IN.LIGHT); run(s, 40);
  assert.equal(s.fighters[1].hp, HP(s, 1) - 30);
});
test('heavy', () => {
  const s = near();
  tap(s, IN.HEAVY); run(s, 8);
  assert.equal(s.fighters[1].hp, HP(s, 1));
  run(s, 1);
  assert.equal(s.fighters[1].hp, HP(s, 1) - 90);
});
test('buffer fires when the fighter becomes free', () => {
  const s = place(newFight(), 300, 700); const [f0] = s.fighters;
  tap(s, IN.LIGHT); run(s, 8); tap(s, IN.LIGHT); run(s, 6);
  assert.equal(f0.action, 'attack'); assert.equal(f0.actionTick, 0);
});
test('buffer expires', () => {
  const s = place(newFight(), 300, 700); const [f0] = s.fighters;
  tap(s, IN.LIGHT); run(s, 2); tap(s, IN.LIGHT); run(s, 12);
  assert.equal(f0.action, 'idle');
});
test('KO', () => {
  const s = place(newFight({ chars: ['babbo', 'babbo'] }), 400, 500); const [, f1] = s.fighters;
  f1.hp = 20;
  tap(s, IN.LIGHT);
  const ev = runCollect(s, 4);
  assert.equal(f1.hp, 0); assert.equal(s.phase, 'ko');
  assert.ok(ev.some((e) => e.type === 'ko' && e.loser === 1));
});
