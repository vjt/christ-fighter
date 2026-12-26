import test from 'node:test';
import assert from 'node:assert/strict';
import { getChar } from '../../src/data/roster.js';
import { cpuInput } from '../../src/ai/cpu.js';
import { IN } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { gaugeOf } from '../../src/sim/carismi/index.js';
import { HP, newFight, place, run, runCollect } from '../helpers/sim.js';

const near = (chars, x) => run(place(newFight({ chars }), 500, 500 + x), 1);
// Margherita: Gatti. The cat on her shoulder strikes who stays near for too long.
const { within, patience, back } = getChar('margherita').carisma.params, awake = (x = 110) => near(['margherita', 'babbo'], x);
const cats = (ev) => ev.filter((e) => e.type === 'body');
test('who stays near for too long gets the cat, by itself, while she does something else or nothing; then it is away for a while', () => {
  const s = awake(), [m, o] = s.fighters; assert.deepEqual(gaugeOf(s, m), { full: back, now: back, lit: true }); assert.deepEqual(cats(runCollect(s, patience - 1)), []); const [c] = cats(runCollect(s, 1)); assert.deepEqual([c.idx, c.move], [0, 'graffio']);
  const [e] = runCollect(s, 12).filter((x) => x.type === 'hit'); assert.deepEqual([e.move, e.attacker], ['graffio', 0]); assert.equal(m.action, 'idle'); assert.equal(HP(s, 1) - o.hp, e.damage); run(s, 40); assert.equal(m.carisma.near, 0); assert.ok(!gaugeOf(s, m).lit);
  let n = 0; while (!cats(s.events).length) { place(s, 500, 610); run(s, 1); n += 1; assert.ok(n < back + 200); } assert.ok(n > back - 60 + patience - 20, `${n}`);
});
test('he who comes and goes is let be, and so is he who is far; she does not send it while she strikes or is struck', () => {
  const s = awake(); for (let i = 0; i < 6; i++) { place(s, 500, 610); assert.deepEqual(cats(runCollect(s, patience - 10)), []); place(s, 500, 500 + within + 60); assert.deepEqual(cats(runCollect(s, 5)), []); }
  assert.deepEqual(cats(runCollect(near(['margherita', 'babbo'], within + 10), 300)), []);
  const t = awake(95); t.fighters[0].carisma.near = patience - 1; run(t, 1, IN.HEAVY); while (!t.bodies.length) { assert.equal(t.fighters[0].action, 'attack'); place(t, 500, 595); run(t, 1); } assert.equal(t.fighters[0].action, 'idle', 'as soon as she is free');
});
test('it is one cat: the one that runs is that of her shoulder, and until it is back the button gives the Meteora', () => {
  const s = awake(700), [m] = s.fighters; run(s, 1, IN.SPECIAL | IN.SW_LEFT); while (!s.bodies.length) run(s, 1); assert.equal(s.bodies[0].move, 'zampata'); while (s.bodies.length) run(s, 1); assert.ok(m.carisma.away > back - 3); while (m.action !== 'idle') run(s, 1);
  place(s, 500, 610); assert.deepEqual(cats(runCollect(s, patience + 20)), []); place(s, 500, 1200); run(s, 1, IN.SPECIAL | IN.SW_LEFT); assert.equal(m.moveId, 'meteora'); while (m.carisma.away || m.action !== 'idle' || s.projectiles.length) { place(s, 500, 1200); run(s, 1); } run(s, 1, IN.SPECIAL | IN.SW_LEFT); assert.equal(m.moveId, 'zampata');
});
test('the hole draws him to her', () => {
  const s = awake(500), [, o] = s.fighters; run(s, 1, IN.SPECIAL | IN.SW_RIGHT); while (!s.hazards.length) run(s, 1); const { x } = o; run(s, 45); assert.ok(o.x < x - 90);
});
test('the computer that plays her keeps away, and steps back from who comes', () => {
  const { stays } = getChar('margherita').ai; let far = 0, n = 0, retreats = 0; for (let seed = 1; seed <= 20; seed++) {
    const s = place(newFight({ chars: ['margherita', 'babbo'], cpu: ['inquisitore', null], seed }), 700, 700 + stays - 80); for (let t = 0; t < 120; t++) { step(s, [cpuInput(s, 0), 0]); n += 1; far += s.fighters[1].x - s.fighters[0].x > getChar('margherita').ai.melee; retreats += s.fighters[0].action === 'walkB'; }
  }
  assert.ok(far / n > 0.6, `far ${far} of ${n}`); assert.ok(retreats > 100, `${retreats}`);
});
test('her hole swallows what he throws', () => {
  const s = awake(500); run(s, 1, IN.SPECIAL | IN.SW_RIGHT); while (!s.hazards.length) run(s, 1); run(s, 1, 0, IN.SPECIAL); while (!s.projectiles.length) run(s, 1); let x = 0; while (s.projectiles.length) { x = s.projectiles[0].x; run(s, 1); } assert.ok(x > 570 && s.hazards.length, `${x}`); assert.equal(HP(s, 0), s.fighters[0].hp);
});
