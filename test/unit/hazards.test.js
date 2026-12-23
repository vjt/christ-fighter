import test from 'node:test';
import assert from 'node:assert/strict';
import { CPU_LEVELS, cpuInput } from '../../src/ai/cpu.js';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { IN, STAGE } from '../../src/sim/constants.js';
import { spawnHazard } from '../../src/sim/hazards.js';
import { step } from '../../src/sim/step.js';
import { newFight, place, run, runCollect, tap, HP } from '../helpers/sim.js';

const NAIL = IN.SPECIAL | IN.SW_LEFT;
const fight = (x0 = 300, x1 = 700, chars = ['giuseppe', 'babbo']) => place(newFight({ chars }), x0, x1);
const nail = (x, owner = 0, life = 600) => ({ owner, move: 'chiodo', x, y: 0, w: 24, h: 14, life });
const hits = (events) => events.filter((e) => e.type === 'hit').map((e) => [e.move, e.damage, e.blocked]);

test('the nail is on the floor when its start-up is over', () => {
  const s = fight();
  tap(s, NAIL); run(s, 17); assert.deepEqual(s.hazards, []);
  run(s, 1); assert.deepEqual(s.hazards, [nail(340)]);
});
test('one at a time: the new one takes the place of the old one', () => {
  const s = fight();
  tap(s, NAIL); run(s, 60); s.fighters[0].x = 200;
  tap(s, NAIL); run(s, 30);
  assert.deepEqual(s.hazards.map((h) => h.x), [240]);
});
test('it does not end up behind the wall', () => {
  const s = fight(), [g] = s.fighters;
  for (const [x, facing] of [[STAGE.WALL_R - 10, 1], [STAGE.WALL_L + 10, -1]]) {
    Object.assign(g, { x, facing }); spawnHazard(s, 0, 'chiodo');
    assert.equal(s.hazards.at(-1).x, facing === 1 ? STAGE.WALL_R : STAGE.WALL_L);
  }
});
test('who walks onto it is stunned, once', () => {
  const s = fight(), [, b] = s.fighters;
  tap(s, NAIL); run(s, 40);
  const seen = runCollect(s, 120, 0, IN.LEFT);
  assert.deepEqual(hits(seen), [['chiodo', 30, false]]);
  assert.deepEqual(s.hazards, []); assert.equal(b.hp, HP(s, 1) - 30);
});
test('no guard stops it, and it does not push', () => {
  const s = fight(), [, b] = s.fighters;
  run(s, 5, 0, IN.RIGHT); s.hazards.push(nail(b.x)); tap(s, 0, IN.RIGHT);
  assert.deepEqual(hits(s.events), [['chiodo', 30, false]]);
  assert.deepEqual([b.action, b.stun, b.hp, b.vx, b.struck], ['hitstun', 36, HP(s, 1) - 30, 0, false]);
});
test('his own nail does nothing to him; it rusts away', () => {
  const s = fight(), [g] = s.fighters;
  s.hazards.push(nail(g.x, 0, 2));
  tap(s); assert.equal(s.hazards.length, 1);
  tap(s); assert.deepEqual(s.hazards, []);
  assert.equal(g.hp, HP(s, 0));
});
test('jump it, or go over it while nothing can touch you', () => {
  const s = fight(), [, b] = s.fighters;
  Object.assign(b, { action: 'jump', y: 40, vy: 3, vx: 0 }); s.hazards.push(nail(b.x));
  assert.deepEqual(hits(runCollect(s, 3)), []); assert.equal(s.hazards.length, 1);
  const t = fight(); t.fighters[1].invuln = 5; t.hazards.push(nail(t.fighters[1].x));
  assert.deepEqual(hits(runCollect(t, 3)), []); assert.equal(t.hazards.length, 1);
});
test('who gets up on it can jump away; it holds who stands there, and the computer jumps as often as its level guards', () => {
  const up = (v, level, press, seed) => { const s = place(newFight({ chars: ['giuseppe', v], cpu: [null, level], seed }), 300, 700), [, o] = s.fighters; Object.assign(o, { action: 'getup', actionTick: 0 }); s.hazards.push(nail(o.x)); const seen = []; for (let i = 0; i < 30; i++) { step(s, [0, press(s, i)]); seen.push(...s.events); } return hits(seen).length; };
  for (const v of ROSTER_ORDER) for (const [held, n] of [[IN.UP | IN.LEFT, 0], [IN.UP | IN.RIGHT, 0], [0, 1]]) assert.equal(up(v, null, () => held), n, `${v} ${held}`);
  for (const [level, { blockPct }] of Object.entries(CPU_LEVELS)) { let away = 0; for (let seed = 1; seed <= 200; seed++) away += 1 - up('babbo', level, (s) => cpuInput(s, 1), seed); assert.ok(Math.abs(away / 2 - blockPct) <= 9, `${level}: ${away} of 200`); }
});
test('an old one that is stepped on while he lays the next is no hit of the next: there is no super on top of it, and the next one comes', () => {
  for (const age of [0, 40]) { // the one of this move, and one that was there
    const s = fight(300, 400), [g, b] = s.fighters; g.meter = 1000; tap(s, NAIL); run(s, age ? 4 : 17); if (age) s.hazards.push(nail(b.x, 0, 600 - age)); else b.x = 350;
    tap(s); assert.equal(hits(s.events).length, 1); assert.equal(g.moveConnect, age ? null : 'hit'); while (s.hitstop) tap(s, IN.SUPER); tap(s, IN.SUPER); assert.equal(g.moveId, age ? 'chiodo' : 'bottega');
  }
});
test('two nails under the same foot are two hits', () => {
  const s = fight(300, 400), [, b] = s.fighters;
  s.hazards.push(nail(b.x), nail(b.x + 5)); tap(s);
  assert.equal(hits(s.events).length, 2); assert.deepEqual(s.hazards, []);
});
test('after the last blow it stays there and hits nobody; the next round starts on a clean floor', () => {
  const s = fight(300, 400), [, b] = s.fighters;
  b.hp = 30; tap(s, IN.LIGHT);
  while (s.phase === 'fight') tap(s);
  s.hazards.push(nail(b.x));
  const seen = runCollect(s, 60);
  assert.equal(s.phase, 'ko'); assert.deepEqual(hits(seen), []); assert.equal(s.hazards.length, 1);
  while (s.phase === 'ko') tap(s);
  assert.deepEqual(s.hazards, []);
});
test('nor is there one on the stage of a finisher', () => {
  const s = fight(300, 400, ['giuseppe', 'gesu']); s.wins = [1, 0]; s.round = 2;
  s.fighters[1].hp = 30; s.fighters[1].carisma.used = true; s.hazards.push(nail(700)); tap(s, IN.LIGHT);
  while (['fight', 'ko'].includes(s.phase)) { assert.equal(s.hazards.length, 1); tap(s); }
  assert.equal(s.phase, 'finish'); assert.deepEqual(s.hazards, []);
});

// --- the steam of Il Bue ---
test('Fiato: a cloud in front of him, off the floor, two at most', () => {
  const s = run(fight(200, 800, ['bue', 'babbo']), 1), [f] = s.fighters;
  tap(s, IN.SPECIAL);
  while (!s.hazards.length) run(s, 1);
  assert.equal(f.actionTick, 16);
  assert.deepEqual(s.hazards, [{ owner: 0, move: 'fiato', x: 320, y: 50, w: 130, h: 130, life: 180 }]);
  for (const xs of [[320, 380], [380, 440]]) {
    while (f.action === 'attack') run(s, 1);
    f.x += 60; tap(s, IN.SPECIAL); run(s, 18);
    assert.deepEqual(s.hazards.map((h) => h.x), xs);
  }
});
test('it scalds who touches it, once; a guard takes most of it', () => {
  for (const [held, hit, action] of [[IN.RIGHT, ['fiato', 6, true], 'blockstun'], [0, ['fiato', 60, false], 'hitstun']]) {
    const s = run(fight(200, 330, ['bue', 'babbo']), 1), [, o] = s.fighters;
    tap(s, IN.SPECIAL, held);
    const seen = [];
    while (!seen.length) { run(s, 1, 0, held); seen.push(...hits(s.events)); }
    assert.deepEqual(seen, [hit]); assert.equal(o.action, action); assert.deepEqual(s.hazards, []);
    assert.deepEqual(hits(runCollect(s, 60)), []);
  }
});
