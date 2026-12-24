import test from 'node:test';
import assert from 'node:assert/strict';
import { getChar } from '../../src/data/roster.js';
import { IN, RULES } from '../../src/sim/constants.js';
import { gaugeOf } from '../../src/sim/carismi/index.js';
import { HP, newFight, place, run, runCollect } from '../helpers/sim.js';

// Germano: Sbrocco. The numbers are his, whatever they are.
const { full, guarded, ticks, deals, hurry } = getChar('germano').carisma.params;
const near = (chars = ['babbo', 'germano'], x = 110) => run(place(newFight({ chars }), 500, 500 + x), 1);
// Fighter 0 gives one COLPO, and the two are themselves again: `held`, what the other one holds.
function jab(s, held = 0) { const ev = [...runCollect(s, 1, IN.LIGHT, held), ...runCollect(s, 11, 0, held)]; while (!s.fighters.every((f) => f.action === 'idle' || f.action === 'walkB')) run(s, 1); place(s, 500, 610); return ev; }
test('Sbrocco fills with what he takes, and with each blow that he guards; not with what he gives', () => {
  const s = near(), [, g] = s.fighters, { damage } = getChar('babbo').moves.L1; assert.deepEqual(g.carisma, { rage: 0, on: 0 });
  jab(s); assert.equal(g.carisma.rage, damage); assert.deepEqual(gaugeOf(s, g), { full, now: damage });
  jab(s, IN.RIGHT); assert.equal(g.carisma.rage, damage + guarded);
  const t = near(['germano', 'babbo']); run(t, 12, IN.LIGHT); assert.ok(t.fighters[1].hp < HP(t, 1)); assert.equal(t.fighters[0].carisma.rage, 0);
});
test('full, it is said once; for a while he hits harder, walks faster and shouts louder, and what he takes counts for nothing', () => {
  const s = near(), [, g] = s.fighters; g.carisma.rage = full - 1; const ev = runCollect(s, 12, IN.LIGHT); assert.deepEqual(ev.filter((e) => e.type === 'carisma'), [{ type: 'carisma', idx: 1 }]);
  assert.equal(g.carisma.rage, 0); assert.ok(g.carisma.on > ticks - 12 && g.carisma.on <= ticks); assert.deepEqual(gaugeOf(s, g), { full: ticks, now: g.carisma.on, lit: true });
  jab(s); assert.equal(g.carisma.rage, 0);
  place(s, 300, 900); run(s, 5, 0, IN.LEFT); assert.equal(900 - g.x, 5 * (getChar('germano').stats.walkF + hurry)); place(s, 500, 610); run(s, 1);
  const was = s.fighters[0].hp; run(s, 12, 0, IN.LIGHT); assert.equal(was - s.fighters[0].hp, Math.floor((getChar('germano').moves.L1.damage * deals) / 100));
  while (g.action !== 'idle') run(s, 1); place(s, 300, 1100); run(s, 1, 0, IN.SPECIAL); run(s, 14); assert.equal(s.projectiles[0].form, 'big');
});
test('it is over after its time, and each round begins without any; he who is beaten is not angry', () => {
  const s = near(), [b, g] = s.fighters; place(s, 200, 1300); g.carisma.on = ticks; run(s, ticks - 1); assert.equal(g.carisma.on, 1); run(s, 1); assert.deepEqual(g.carisma, { rage: 0, on: 0 }); run(s, 1, 0, IN.SPECIAL); run(s, 14); assert.equal(s.projectiles[0].form, undefined);
  while (g.action !== 'idle') run(s, 1); s.projectiles = []; place(s, 500, 610); Object.assign(g.carisma, { rage: full - 1 }); g.hp = 1; const ev = runCollect(s, 12, IN.LIGHT); assert.equal(s.phase, 'ko'); assert.ok(!ev.some((e) => e.type === 'carisma'));
  while (s.phase !== 'fight') run(s, 1); assert.deepEqual(g.carisma, { rage: 0, on: 0 }); assert.ok(b.hp > 0);
});
test('his tirade: one balloon that nothing stops, and nobody is angrier for having thrown it', () => {
  const s = near(['germano', 'gesu'], 700), [g] = s.fighters; run(s, 1, 0, IN.SPECIAL); run(s, 30); assert.equal(s.projectiles.length, 1); g.meter = RULES.METER_MAX; const ev = [...runCollect(s, 1, IN.SUPER), ...runCollect(s, 110)];
  assert.deepEqual(ev.filter((e) => e.type === 'hit').map((e) => [e.attacker, e.move]), [[0, 'sbroccoTotale']]); assert.equal(g.carisma.rage, 0);
});
