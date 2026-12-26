import test from 'node:test';
import assert from 'node:assert/strict';
import { cpuInput } from '../../src/ai/cpu.js';
import { CPU_LEVELS } from '../../src/ai/levels.js';
import { getChar, ROSTER, ROSTER_ORDER } from '../../src/data/roster.js';
import { IN, RULES, STAGE } from '../../src/sim/constants.js';
import { startMove } from '../../src/sim/moves.js';
import { step } from '../../src/sim/step.js';
import { HP, newFight, place, run, runCollect, tap } from '../helpers/sim.js';

const GRAB = IN.SPECIAL | IN.SW_LEFT, AWAY = IN.RIGHT; // Il Bue on the left, unless a test says otherwise
// One tick after they are placed, so that they face each other.
const facing = (chars, x0, x1) => run(place(newFight({ chars }), x0, x1), 1);
const hits = (events) => events.filter((e) => e.type === 'hit').map((e) => [e.move, e.damage, e.blocked]);
function untilHit(s, a = 0, b = 0) {
  for (let i = 0; i < 90; i++) { run(s, 1, a, b); if (hits(s.events).length) return hits(s.events); }
  return [];
}

for (const [how, held] of [['standing', AWAY], ['crouching', AWAY | IN.DOWN]]) {
  test(`Scornata takes who guards ${how}, holds him, and throws him up`, () => {
    const s = facing(['bue', 'babbo'], 300, 380), [, o] = s.fighters;
    tap(s, GRAB, held);
    assert.deepEqual(untilHit(s, 0, held), [['scornata', 140, false]]);
    assert.deepEqual([o.hp, o.action, o.vx, o.vy, s.hitstop], [HP(s, 1) - 140, 'knockdown', 3, 16, 18]);
    const { x } = o;
    run(s, 18); assert.deepEqual([o.x, o.y], [x, 0], 'both stand still while he holds him');
    let top = 0;
    while (o.action === 'knockdown') { run(s, 1); top = Math.max(top, o.y); }
    assert.deepEqual([top, o.x - x], [136, 99]); assert.equal(o.action, 'down');
  });
}
test('back is back for whoever stands on the right, and he throws the other way', () => {
  const s = facing(['babbo', 'bue'], 520, 600), [o] = s.fighters;
  tap(s, IN.LEFT, IN.SPECIAL | IN.SW_RIGHT);
  assert.equal(s.fighters[1].moveId, 'scornata');
  assert.deepEqual(untilHit(s, IN.LEFT, 0), [['scornata', 140, false]]); assert.deepEqual([o.vx, o.vy], [-3, 16]);
});
test('who jumps on the step of the grab is not taken', () => {
  const s = facing(['bue', 'babbo'], 300, 380);
  tap(s, GRAB, IN.UP);
  assert.deepEqual(hits(runCollect(s, 60)), []); assert.equal(s.fighters[1].hp, HP(s, 1));
});
test('nor is who is already reeling: a grab does not go on from another blow', () => {
  for (const action of ['hitstun', 'blockstun']) {
    const s = facing(['bue', 'babbo'], 300, 380);
    tap(s, GRAB); run(s, 5); Object.assign(s.fighters[1], { action, stun: 20, actionTick: 0 });
    assert.deepEqual(hits(runCollect(s, 40)), [], action);
  }
});
// The other one is himself again on step 14, and holds his stick up from there; the hands are out `late` steps after.
test('who has got up, or has guarded a blow, has the time to jump away from a grab, whenever it comes; who stands there is taken', () => {
  for (const [who, id] of [['bue', 'scornata'], ['madonna', 'spire']]) for (const v of ROSTER_ORDER) for (const reeling of [{ action: 'getup', actionTick: 0 }, { action: 'blockstun', stun: 13 }]) for (let late = -1; late < 12; late++) for (const held of [IN.UP | AWAY, 0]) {
    const { startup, active } = getChar(who).moves[id], { w, jumpSquat } = getChar(v).stats, s = facing([who, v], 300, 310 + Math.ceil((getChar(who).stats.w + w) / 2)), seen = [];
    Object.assign(s.fighters[1], reeling); for (let i = 1; i < 14 + late + active; i++) seen.push(...runCollect(s, 1, i === 14 + late - startup ? GRAB : 0, i < 14 ? 0 : held));
    assert.equal(hits(seen).length, !held && late + active - 1 > jumpSquat ? 1 : 0, `${id} on ${v}, ${reeling.action}, ${late}, ${held}`);
  }
});
test('the computer jumps as it gets up beside who has a grab, as often as its level guards', () => {
  for (const [level, { blockPct }] of Object.entries(CPU_LEVELS)) {
    let away = 0; for (let seed = 1; seed <= 200; seed++) {
      const s = place(newFight({ chars: ['bue', 'babbo'], cpu: [null, level], seed }), 300, 413), seen = []; Object.assign(s.fighters[1], { action: 'getup', actionTick: 0 });
      for (let i = 1; i < 25; i++) { step(s, [i === 12 ? GRAB : 0, cpuInput(s, 1)]); seen.push(...s.events); } away += hits(seen).length ? 0 : 1; // on the first step on which it can take him
    }
    assert.ok(Math.abs(away / 2 - blockPct) <= 9, `${level}: ${away} of 200`);
  }
});
test('armor does not help', () => {
  const s = facing(['bue', 'giuseppe'], 300, 380), [, g] = s.fighters;
  tap(s, GRAB); run(s, 1); tap(s, 0, IN.HEAVY);
  assert.equal(g.moveId, 'H');
  assert.deepEqual(untilHit(s), [['scornata', 140, false]]);
  assert.deepEqual([g.action, g.armorUsed], ['knockdown', 0]);
});
test('thrown by the last blow of any move that launches, there is time to get up before the finisher', () => {
  const presses = { scornata: GRAB, spire: GRAB, aratura: IN.SUPER, supernova: IN.SUPER, doppio: IN.SPECIAL | IN.SW_LEFT, abbraccio: IN.SPECIAL | IN.SW_LEFT, throw: IN.LIGHT | IN.LOW_LIGHT };
  const thrown = Object.keys(ROSTER).flatMap((id) => Object.entries(getChar(id).moves).filter(([, m]) => m.launch).map(([move, m]) => [id, move, m.launch]));
  for (const [id, move, launch] of thrown) {
    const s = facing([id, 'babbo'], 300, 380), [f, o] = s.fighters;
    o.hp = 1; f.meter = RULES.METER_MAX; if (presses[move]) tap(s, presses[move]); else { assert.ok(Object.values(getChar(id).moves).some((m) => m.chain === move), move); startMove(s, f, move); } // the end of a chain has no button of its own
    assert.equal(f.moveId, move);
    untilHit(s);
    assert.deepEqual([s.phase, o.vy], ['ko', launch.vy], move);
    while (o.action === 'knockdown') run(s, 1);
    assert.equal(o.action, 'down', move);
    assert.ok(s.phaseTicks + RULES.DOWN_TICKS + RULES.GETUP_TICKS < RULES.KO_TICKS, `${move}: on the floor at ${s.phaseTicks}`);
  }
});

test('Zoccolata: guard it crouching, or jump it', () => {
  const wave = (gap, held, jumpAt = -1) => { // jumpAt: ticks after the press; the wave is out on 18
    const s = facing(['bue', 'babbo'], STAGE.WALL_R - gap, STAGE.WALL_R), [, o] = s.fighters, events = [];
    tap(s, IN.SPECIAL | IN.SW_UP, held);
    for (let i = 0; i < 90; i++) events.push(...runCollect(s, 1, 0, held | (i === jumpAt ? IN.UP : 0)));
    return [hits(events), HP(s, 1) - o.hp];
  };
  assert.deepEqual(wave(210, AWAY), [[['zoccolata', 70, false]], 70]);
  assert.deepEqual(wave(210, AWAY | IN.DOWN), [[['zoccolata', 8, true]], 8]);
  assert.deepEqual(wave(210, 0, 12), [[], 0]); // from near, on the stomp
  assert.deepEqual(wave(300, 0, 22), [[], 0]); // from far there is time to see the wave
});
test('the two lights: the second throws to the floor', () => {
  const s = facing(['bue', 'babbo'], 300, 400), events = [];
  for (let i = 0; i < 60; i++) events.push(...runCollect(s, 1, i % 8 === 0 ? IN.LIGHT : 0));
  assert.deepEqual(hits(events), [['L1', 45, false], ['L2', 65, false]]); assert.equal(s.fighters[1].action, 'down');
});
test('Aratura ploughs: the one he hits goes back with him', () => {
  const s = facing(['bue', 'babbo'], 300, 400), [f, o] = s.fighters;
  f.meter = RULES.METER_MAX; tap(s, IN.SUPER);
  assert.deepEqual(untilHit(s), [['aratura', 340, false]]);
  while (f.action === 'attack') run(s, 1);
  assert.ok(f.x > 540 && o.x > f.x, `${f.x} ${o.x}`);
});
