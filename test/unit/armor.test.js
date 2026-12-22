import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { getMove } from '../../src/sim/moves.js';
import { newFight, place, run, tap, HP } from '../helpers/sim.js';

// Giuseppe on the left, the other 100 units from him.
const fight = (other = 'babbo') => place(newFight({ chars: ['giuseppe', other] }), 300, 400);
// n steps with nothing pressed; every hit as [attacker, move, damage, armored].
function hits(s, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    tap(s);
    for (const e of s.events) if (e.type === 'hit') out.push([e.attacker, e.move, e.damage, !!e.armored]);
  }
  return out;
}
const until = (s, n) => { for (let i = 0; i < n; i++) { tap(s); if (s.events.some((e) => e.type === 'hit')) return s.events.filter((e) => e.type === 'hit'); } return []; };

test('his specials: back is the nail, down the neutral one', () => {
  for (const [bits, move] of [[IN.SW_LEFT, 'chiodo'], [IN.DOWN, 'martello'], [IN.SW_RIGHT, 'pialla'], [IN.UP, 'sega']]) {
    const s = tap(fight(), IN.SPECIAL | bits);
    assert.equal(s.fighters[0].moveId, move);
  }
});
test('the hammer goes through a jab: he pays for it and hits', () => {
  const s = fight(), [g, b] = s.fighters;
  tap(s, IN.HEAVY); run(s, 5); tap(s, 0, IN.LIGHT);
  const [e] = until(s, 20);
  assert.deepEqual([e.move, e.damage, e.armored, e.blocked, e.combo], ['L1', 30, true, false, 0]);
  assert.deepEqual([g.hp, g.action, g.moveId, g.armorUsed, g.comboHits], [970, 'attack', 'H', 1, 0]);
  assert.equal(b.moveConnect, 'hit'); // he may chain
  assert.ok(s.hitstop > 0); assert.deepEqual([b.meter, g.meter], [30, 18]);
  assert.deepEqual(hits(s, 20), [[0, 'H', 80, false]]);
  assert.deepEqual([b.hp, b.action], [HP(s, 1) - 80, 'hitstun']);
});
test('the second hit of a string breaks it', () => {
  const s = fight(), [g] = s.fighters;
  tap(s, IN.HEAVY); tap(s, 0, IN.LIGHT);
  assert.equal(until(s, 20)[0].armored, true);
  tap(s, 0, IN.LIGHT);
  const [e] = until(s, 30);
  assert.deepEqual([e.move, !!e.armored, g.hp, g.action], ['L2', false, 940, 'hitstun']);
});
test('a super breaks it', () => {
  const s = fight('gesu'), [g, j] = s.fighters;
  j.meter = 1000;
  tap(s, IN.HEAVY); tap(s); tap(s, 0, IN.SUPER);
  assert.deepEqual(hits(s, 80), [[1, 'cacciata', 300, false]]);
  assert.ok(['knockdown', 'down'].includes(g.action), g.action);
});
test('a move without armor: the faster jab wins', () => {
  const s = tap(fight(), IN.LIGHT, IN.LIGHT), [g] = s.fighters;
  assert.deepEqual(until(s, 20).map((e) => [e.attacker, !!e.armored]), [[1, false]]);
  assert.deepEqual([g.hp, g.action], [970, 'hitstun']);
});
test('a special has it too', () => {
  const s = fight(), [g, b] = s.fighters;
  tap(s, IN.SPECIAL | IN.SW_RIGHT); run(s, 2); tap(s, 0, IN.LIGHT);
  assert.deepEqual(hits(s, 30), [[1, 'L1', 30, true], [0, 'pialla', 80, false]]);
  assert.equal(g.hp, 970); assert.ok(['knockdown', 'down'].includes(b.action), b.action);
});
test('it takes a projectile as well', () => {
  const s = fight(), [g] = s.fighters;
  place(s, 200, 600);
  tap(s, 0, IN.SPECIAL);
  while (!s.projectiles.length) tap(s);
  while (s.projectiles[0].x > 330) tap(s);
  tap(s, IN.HEAVY);
  const [e] = until(s, 60);
  assert.deepEqual([e.move, e.armored, g.action, g.moveId], ['regalo', true, 'attack', 'H']);
});
test('no armor in recovery: a missed hammer is punished with one hit', () => {
  const s = fight(), [g] = s.fighters;
  tap(s, IN.HEAVY);
  const m = getMove(g);
  g.actionTick = m.startup + m.active; g.moveConnect = 'hit'; // it is over
  tap(s, 0, IN.LIGHT);
  const [e] = until(s, 20);
  assert.deepEqual([!!e.armored, g.action], [false, 'hitstun']);
});
test('every armored move starts whole', () => {
  const s = fight(), [g] = s.fighters;
  g.armorUsed = 1; tap(s, IN.HEAVY);
  assert.equal(g.armorUsed, 0);
});
test('the hit that takes the last health kills, armor or not', () => {
  const s = fight(), [g] = s.fighters;
  g.hp = 30;
  tap(s, IN.HEAVY); run(s, 5); tap(s, 0, IN.LIGHT);
  const [e] = until(s, 20);
  assert.deepEqual([!!e.armored, g.hp, g.action], [false, 0, 'knockdown']);
});
