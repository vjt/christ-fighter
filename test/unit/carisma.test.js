import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { createMatch } from '../../src/sim/match.js';
import { step } from '../../src/sim/step.js';
import { callCarisma } from '../../src/sim/carismi/index.js';
import { newFight, run, tap, place, HP, runCollect } from '../helpers/sim.js';

const lethal = () => { const s = place(newFight(), 400, 500); s.fighters[1].hp = 20; return s; };

test('lethal hit: Gesu starts rising', () => {
  const s = lethal(); const [, f1] = s.fighters;
  const ev = [...runCollect(s, 1, IN.LIGHT), ...runCollect(s, 4)];
  assert.equal(s.phase, 'fight'); assert.equal(f1.hp, 0);
  assert.equal(f1.action, 'risorge'); assert.ok(f1.carisma.used);
  assert.ok(ev.some((e) => e.type === 'resurrection' && e.stage === 0));
});
test('he rises to 250 and becomes idle; the timer waits', () => {
  const s = lethal(); const [, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 4);
  const t = s.timer;
  run(s, 5); run(s, 120);
  assert.equal(f1.hp, 250);
  run(s, 30);
  assert.equal(f1.action, 'idle');
  assert.equal(s.timer, t);
});
test('the shove', () => {
  const s = lethal();
  tap(s, IN.LIGHT); run(s, 4); run(s, 5); run(s, 120);
  run(s, 12);
  assert.equal(s.fighters[0].x, 322);
});
test('invulnerable while down and for 30 ticks after', () => {
  const s = lethal(); const [f0, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 4); run(s, 5);
  const blows = [];
  for (let i = 0; i < 150; i++) { // a blow every 12 ticks, from where it would reach him
    place(s, 400, 500); f0.vx = 0;
    if (f0.action === 'idle') blows.push(s.tick);
    tap(s, f0.action === 'idle' ? IN.LIGHT : 0);
    assert.ok(!s.events.some((e) => e.type === 'hit'), `hit ${i} ticks into the resurrection`);
  }
  assert.ok(blows.length >= 8, `${blows.length} blows`);
  while (f0.action !== 'idle') run(s, 1);
  place(s, 400, 500); f0.vx = 0;
  const hp = f1.hp;
  tap(s, IN.LIGHT); run(s, 8);
  assert.equal(f1.hp, hp);
  run(s, 40); place(s, 400, 500); f0.vx = 0; run(s, 5);
  tap(s, IN.LIGHT); run(s, 4);
  assert.ok(f1.hp < hp);
});
test('the second death is final', () => {
  const s = lethal(); const [, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 4); run(s, 5); run(s, 150); run(s, 40);
  place(s, 400, 500); s.fighters[0].vx = 0; f1.hp = 10;
  run(s, 10); tap(s, IN.LIGHT); run(s, 5);
  assert.equal(s.phase, 'ko');
});
test('once per match, a new match resets it', () => {
  const s = lethal(); const [, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 4); run(s, 5); run(s, 150); run(s, 40);
  f1.hp = 0; run(s, 1);
  assert.equal(s.phase, 'ko');
  assert.equal(createMatch().fighters[1].carisma.used, false);
});
test('time-up does not trigger it', () => {
  const s = newFight(); s.timer = 1; s.fighters[1].hp = 100;
  run(s, 2);
  assert.equal(s.phase, 'timeup'); assert.equal(s.fighters[1].carisma.used, false);
});
test('double KO: Gesu rises, Babbo loses', () => {
  const s = place(newFight(), 400, 500);
  s.fighters[0].hp = 10; s.fighters[1].hp = 10;
  tap(s, IN.LIGHT, 0); tap(s, 0, IN.LIGHT); run(s, 3);
  assert.equal(s.phase, 'ko'); assert.equal(s.roundWinner, 1);
});
test('Babbo has no such hook', () => {
  const s = newFight();
  assert.equal(callCarisma(s, s.fighters[0], 'noSuchHook'), undefined);
});

test('a round that ends while he rises: the next one starts clean, the resurrection stays spent', () => {
  const s = place(newFight(), 400, 500);
  s.fighters[0].hp = 10; s.fighters[1].hp = 10;
  tap(s, IN.LIGHT, 0); tap(s, 0, IN.LIGHT); run(s, 3);
  assert.equal(s.phase, 'ko'); assert.ok(s.fighters[1].carisma.rising > 0);
  while (s.phase !== 'fight') run(s, 1);
  assert.equal(s.round, 2);
  const f1 = s.fighters[1], t = s.timer;
  assert.equal(f1.carisma.rising, 0); assert.equal(f1.carisma.used, true);
  run(s, 160);
  assert.equal(f1.hp, HP(s, 1)); assert.equal(s.timer, t - 160);
  f1.hp = 0; run(s, 1);
  assert.equal(s.phase, 'ko');
});
