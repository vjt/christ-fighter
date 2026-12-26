import test from 'node:test';
import assert from 'node:assert/strict';
import { getChar } from '../../src/data/roster.js';
import { cpuInput } from '../../src/ai/cpu.js';
import { IN, RULES } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { HP, newFight, place, run, runCollect } from '../helpers/sim.js';

// Padre Pio: Stimmate, and what he does from far. The numbers are his, whatever they are.
const near = (chars, x) => run(place(newFight({ chars }), 500, 500 + x), 1);
const { startup, projectile: { cost, damage, forms: { weak } } } = getChar('padrepio').moves.stimmate;
const shine = (s) => { run(s, 1, IN.SPECIAL); while (!s.projectiles.length) run(s, 1); }, hits = (ev) => ev.filter((e) => e.type === 'hit');
test('he pays for his light on the tick on which it leaves, not when he begins; who is struck before pays nothing', () => {
  const s = near(['padrepio', 'babbo'], 700), [p] = s.fighters; run(s, 1, IN.SPECIAL); run(s, startup - 1); assert.equal(p.hp, HP(s, 0)); assert.equal(s.projectiles.length, 0); run(s, 1); assert.equal(s.projectiles.length, 1); assert.equal(HP(s, 0) - p.hp, cost);
  assert.deepEqual(hits(runCollect(s, 100)).map((e) => e.damage), [damage]);
  const t = near(['padrepio', 'babbo'], 110); run(t, 1, IN.SPECIAL); run(t, 3); run(t, 1, 0, IN.LIGHT); while (t.fighters[0].action === 'attack') run(t, 1); assert.equal(t.fighters[0].hp, HP(t, 0) - getChar('babbo').moves.L1.damage); assert.equal(t.projectiles.length, 0);
});
test('he cannot die of it: who has no more to give throws a weak one, for nothing', () => {
  const s = near(['padrepio', 'babbo'], 700), [p] = s.fighters; p.hp = cost + 1; shine(s); assert.equal(p.hp, 1); assert.equal(s.projectiles[0].form, undefined); while (s.projectiles.length || p.action !== 'idle') run(s, 1);
  shine(s); assert.equal(p.hp, 1); assert.equal(s.projectiles[0].form, 'weak'); const [e] = hits(runCollect(s, 100)); assert.deepEqual([e.damage, e.force, s.phase], [weak.damage, weak.hitstop, 'fight']);
});
test('Bilocazione: he is behind the other one too, and strikes him toward himself; the violets slow who walks in them', () => {
  const s = near(['padrepio', 'babbo'], 500), [, o] = s.fighters; run(s, 1, IN.SPECIAL | IN.SW_RIGHT); while (!s.bodies.length) run(s, 1); assert.ok(s.bodies[0].x > o.x && s.bodies[0].facing === -1); const { x } = o, [e] = hits(runCollect(s, 45)); assert.equal(e.move, 'bilocazione'); assert.ok(o.x < x);
  const t = near(['padrepio', 'babbo'], 160), [p, b] = t.fighters; run(t, 1, IN.SPECIAL | IN.SW_LEFT); while (!t.hazards.length) run(t, 1); while (p.action !== 'idle') run(t, 1); const at = b.x; run(t, 4, 0, IN.LEFT); assert.equal(at - b.x, 4 * Math.floor((getChar('babbo').stats.walkF * getChar('padrepio').moves.viole.hazard.slows) / 100)); assert.equal(b.hp, HP(t, 1));
});
test('the Miracolo crosses the stage; who jumps it is not struck', () => {
  for (const held of [0, IN.DOWN]) { const s = near(['padrepio', 'babbo'], 900); s.fighters[0].meter = RULES.METER_MAX; run(s, 1, IN.SUPER, held); assert.equal(hits(runCollect(s, 90, 0, held)).filter((e) => !e.blocked).length, 1); }
  const s = near(['padrepio', 'babbo'], 900), [p, o] = s.fighters; p.meter = RULES.METER_MAX; run(s, 1, IN.SUPER); while (s.freeze) run(s, 1); run(s, 4); o.action = 'jump'; o.y = 200; o.vy = 15; assert.equal(hits(runCollect(s, 30)).length, 0);
});
test('the computer that plays him keeps away, and steps back from who comes; less so where the level is for who is still learning', () => {
  const stays = getChar('padrepio').ai.stays.at(-1), all = 2000, from = (level, x) => { let closer = 0; for (let seed = 1; seed <= 10; seed++) { const s = place(newFight({ chars: ['padrepio', 'babbo'], cpu: [level, null], seed }), 400, 400 + stays); for (let t = 0; t < 200; t++) { step(s, [cpuInput(s, 0), 0]); closer += Math.abs(s.fighters[1].x - s.fighters[0].x) < x; } } return closer; };
  const best = from('inquisitore', stays - 100), plain = from('parroco', stays - 100); assert.ok(best < 0.3 * all, `${best} of ${all}`); assert.ok(plain > 1.5 * best, `${plain} after ${best}`);
});
