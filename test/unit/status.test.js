import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, STAGE } from '../../src/sim/constants.js';
import { HP, newFight, place, run, runCollect, tap } from '../helpers/sim.js';

// Poison, and what else La Madonna Serpente brings into the rules: the low profile and a grab that pulls.
const facing = (chars, x0, x1) => run(place(newFight({ chars }), x0, x1), 1);
const hits = (events) => events.filter((e) => e.type === 'hit').map((e) => [e.move, e.damage, e.blocked]);
const bitten = () => { const s = facing(['madonna', 'babbo'], 300, 400); tap(s, IN.HEAVY); run(s, 9); assert.deepEqual(hits(s.events), [['H', 70, false]]); return s; };

test('her bite poisons: 50 points in 300 ticks of the fight, one every six', () => {
  const s = bitten(), [, o] = s.fighters, { hp } = o;
  assert.deepEqual([o.status.poison, hp], [299, HP(s, 1) - 70]);
  run(s, 9); assert.deepEqual([o.status.poison, o.hp], [299, hp], 'it waits while the game stands still for the hit');
  run(s, 4); assert.equal(o.hp, hp); run(s, 1); assert.deepEqual([o.status.poison, o.hp], [294, hp - 1]);
  run(s, 293); assert.equal(o.status.poison, 1);
  run(s, 1); assert.deepEqual([o.status.poison, o.hp, s.phase], [0, hp - 50, 'fight']);
  run(s, 60); assert.equal(o.hp, hp - 50);
});
test('never the last point, and it ends no round', () => {
  const s = facing(['madonna', 'babbo'], 300, 700), [, o] = s.fighters;
  Object.assign(o, { hp: 3 }); o.status.poison = 300;
  run(s, 300); assert.deepEqual([o.hp, o.status.poison, s.phase], [1, 0, 'fight']);
});
test('it is no hit: he goes on with what he is doing, and nobody gets FEDE for it', () => {
  const s = facing(['madonna', 'babbo'], 200, 800), [f, o] = s.fighters;
  o.status.poison = 60;
  const events = runCollect(s, 30, 0, IN.LEFT);
  assert.deepEqual([o.action, o.comboHits, o.meter, f.meter, o.hp], ['walkF', 0, 0, 0, HP(s, 1) - 5]); assert.deepEqual(events, []);
});
test('a guard keeps it out', () => {
  const s = facing(['madonna', 'babbo'], STAGE.WALL_R - 80, STAGE.WALL_R), [, o] = s.fighters;
  tap(s, IN.HEAVY, IN.RIGHT);
  assert.deepEqual(hits(runCollect(s, 30, 0, IN.RIGHT)), [['H', 0, true]]); assert.deepEqual([o.status.poison, o.hp], [0, HP(s, 1)]);
});
test('a second dose starts the clock again, it does not add to it', () => {
  const s = bitten(), [f, o] = s.fighters;
  run(s, 188); assert.equal(o.status.poison, 120);
  place(s, 300, 400); Object.assign(o, { action: 'idle', vx: 0 }); Object.assign(f, { action: 'idle', moveId: null });
  tap(s, IN.HEAVY); while (!hits(s.events).length) run(s, 1);
  assert.equal(o.status.poison, 299);
});
test('her spit, her slither and her super poison too, her other blows do not', () => {
  for (const [press, move, dose, gap] of [[IN.SPECIAL, 'sputo', true, 200], [IN.SPECIAL | IN.SW_RIGHT, 'strisciata', true, 120], [IN.SUPER, 'peccato', true, 150], [IN.LIGHT, 'L1', false, 100], [IN.LOW_LIGHT, 'K1', false, 150]]) {
    const s = facing(['madonna', 'babbo'], 300, 300 + gap); s.fighters[0].meter = 1000;
    tap(s, press);
    assert.deepEqual(hits(runCollect(s, 90)).map(([id]) => id), [move]); assert.equal(s.fighters[1].status.poison > 0, dose, move);
  }
});
test('who takes the blow on his armor takes the poison', () => {
  const s = facing(['madonna', 'giuseppe'], 300, 400), [, g] = s.fighters;
  tap(s, IN.HEAVY); run(s, 3); tap(s, 0, IN.HEAVY);
  const events = runCollect(s, 6);
  assert.deepEqual(hits(events), [['H', 70, false]]); assert.equal(events.find((e) => e.type === 'hit').armored, true);
  assert.deepEqual([g.moveId, g.status.poison], ['H', 299]);
});
test('a new round starts clean', () => {
  const s = bitten(), [, o] = s.fighters;
  o.hp = 1; run(s, 40); Object.assign(o, { action: 'idle', x: 400 }); place(s, 300, 400);
  tap(s, IN.LIGHT); while (s.round === 1) run(s, 1);
  assert.equal(o.status.poison, 0);
});

test('Spire: she takes him from afar and drops him next to her', () => {
  const s = facing(['madonna', 'gesu'], 300, 420), [f, o] = s.fighters;
  tap(s, IN.SPECIAL | IN.SW_LEFT);
  while (!hits(s.events).length) run(s, 1);
  assert.deepEqual([hits(s.events), o.vx, o.vy], [[['spire', 120, false]], -3, 8]);
  while (o.action === 'knockdown') run(s, 1);
  assert.equal(o.x - f.x, 69);
  const j = facing(['madonna', 'babbo'], 300, 420);
  tap(j, IN.SPECIAL | IN.SW_LEFT, IN.UP); assert.deepEqual(hits(runCollect(j, 60)), []);
});
test('Strisciata goes under a jab, whenever it comes', () => {
  for (const late of [0, 3, 6]) {
    const s = facing(['madonna', 'babbo'], 300, 420), events = [];
    tap(s, IN.SPECIAL | IN.SW_RIGHT, late ? 0 : IN.LIGHT);
    for (let i = 1; i < 40; i++) events.push(...runCollect(s, 1, 0, i === late ? IN.LIGHT : 0));
    assert.deepEqual(hits(events), [['strisciata', 70, false]], `${late}`);
  }
});
test('and under the fish, up to the end of her active ticks', () => {
  for (const [tick, hit] of [[6, []], [19, []], [20, [['pesce', 60, false]]]]) {
    const s = facing(['gesu', 'madonna'], 300, 700), [, m] = s.fighters;
    Object.assign(m, { action: 'attack', moveId: 'strisciata', actionTick: tick, moveConnect: null });
    s.projectiles.push({ owner: 0, move: 'pesce', x: m.x, y: 130, vx: 0, vy: 0, g: 0, w: 40, h: 24, life: 20 });
    run(s, 1); assert.deepEqual(hits(s.events), hit, `${tick}`);
  }
});
test('crouching she is under the fish and the parcel, not under the hammer and the wave', () => {
  for (const [foe, press, hit] of [['gesu', IN.SPECIAL, []], ['babbo', IN.SPECIAL, []], ['giuseppe', IN.SPECIAL, ['martello']], ['bue', IN.SPECIAL | IN.SW_UP, ['zoccolata']]]) {
    const s = facing([foe, 'madonna'], 400, 600);
    tap(s, press, IN.DOWN);
    assert.deepEqual(hits(runCollect(s, 90, 0, IN.DOWN)).map(([id]) => id), hit, foe);
  }
});
