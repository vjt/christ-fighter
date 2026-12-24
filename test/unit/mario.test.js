import test from 'node:test';
import assert from 'node:assert/strict';
import { getChar } from '../../src/data/roster.js';
import { cpuInput } from '../../src/ai/cpu.js';
import { IN, RULES } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { HP, newFight, place, run, runCollect } from '../helpers/sim.js';

// Mario: Panza. What is thrown at him sinks into his belly, as long as he stands there or comes forward. The numbers are his, whatever they are.
const near = (chars, x) => run(place(newFight({ chars }), 500, 500 + x), 1);
const { share } = getChar('mario').carisma.params;
test('what is thrown at him costs him its share, and he does not flinch: standing, and coming forward', () => {
  for (const [held, action] of [[0, 'idle'], [IN.LEFT, 'walkF']]) {
    const s = near(['babbo', 'mario'], 400), [, m] = s.fighters; run(s, 1, IN.SPECIAL); const ev = runCollect(s, 80, 0, held), [e, ...more] = ev.filter((x) => x.type === 'hit'), { damage } = getChar('babbo').moves.regalo.projectile;
    assert.deepEqual([e.damage, e.armored, more.length], [Math.floor((damage * share) / 100), true, 0], action); assert.equal(HP(s, 1) - m.hp, e.damage); assert.equal(m.action, action); assert.equal(m.armorUsed, 0);
  }
});
test('not crouched, not in the air, not while he does something; a guard is a guard; not a super, not what would be his end, and not a cloud', () => {
  const plain = (set, held = 0, chars = ['babbo', 'mario'], bits = IN.SPECIAL) => { const s = near(chars, 400); set?.(s); run(s, 1, bits, held); const e = runCollect(s, 140, 0, held).find((x) => x.type === 'hit'); assert.ok(e, 'it lands'); return !e.armored && !e.blocked; };
  assert.ok(plain(null, IN.DOWN)); assert.ok(plain((s) => { s.fighters[1].hp = 40; })); assert.ok(plain((s) => { s.fighters[0].meter = RULES.METER_MAX; place(s, 500, 1300); }, 0, ['germano', 'mario'], IN.SUPER));
  const s = near(['babbo', 'mario'], 400); run(s, 1, IN.SPECIAL); while (!(s.projectiles[0]?.x > 700)) run(s, 1); const hit = runCollect(s, 40, 0, IN.HEAVY).find((x) => x.type === 'hit' && x.attacker === 0); assert.ok(hit && !hit.armored, 'in a blow of his own');
  const g = near(['babbo', 'mario'], 200); run(g, 1, IN.SPECIAL, IN.RIGHT); assert.ok(runCollect(g, 90, 0, IN.RIGHT).some((x) => x.blocked));
  const b = near(['bue', 'mario'], 150); run(b, 1, IN.SPECIAL); const [cloud] = runCollect(b, 40).filter((x) => x.type === 'hit'); assert.deepEqual([cloud.move, !!cloud.armored], ['fiato', false]);
});
test('he has one washing machine, and it is in the way of the other one, not in his', () => {
  const s = near(['mario', 'babbo'], 700), [m] = s.fighters; run(s, 1, IN.SPECIAL | IN.SW_RIGHT); while (!s.hazards.length) run(s, 1); const [w] = s.hazards; assert.ok(w.x > 700 && w.x < 1100, `${w.x}`);
  while (m.action !== 'idle') run(s, 1); run(s, 1, IN.SPECIAL | IN.SW_RIGHT); assert.equal(m.moveId, 'ciabatta'); while (s.projectiles.length || m.action !== 'idle') run(s, 1); place(s, w.x - 60, 1300); assert.ok(!runCollect(s, 20).some((e) => e.type === 'hit')); s.fighters[1].x = w.x + 40; const ev = runCollect(s, 2).filter((e) => e.type === 'hit'); assert.deepEqual(ev.map((e) => [e.attacker, e.move]), [[0, 'lavatrice']]);
});
test('the computer that plays him walks on through what is thrown at him', () => {
  let on = 0; for (let seed = 1; seed <= 10; seed++) { const s = place(newFight({ chars: ['babbo', 'mario'], cpu: [null, 'inquisitore'], seed }), 400, 800); step(s, [IN.SPECIAL, cpuInput(s, 1)]); let back = 0; for (let t = 0; t < 40; t++) { step(s, [0, cpuInput(s, 1)]); back += s.fighters[1].action === 'walkB' || s.fighters[1].action === 'blockstun'; } on += back === 0; }
  assert.ok(on >= 9, `${on} of 10`);
});
test('but a super that is thrown at him he guards, as anybody does', () => {
  let guarded = 0; for (let seed = 1; seed <= 40; seed++) { const s = place(newFight({ chars: ['germano', 'mario'], cpu: [null, 'inquisitore'], seed }), 400, 700); s.fighters[0].meter = RULES.METER_MAX; const ev = []; for (let t = 0; t < 120; t++) { step(s, [t === 0 ? IN.SUPER : 0, cpuInput(s, 1)]); ev.push(...s.events); } guarded += ev.some((e) => e.type === 'hit' && e.attacker === 0 && e.blocked); }
  assert.ok(guarded >= 16, `${guarded} of 40`);
});
