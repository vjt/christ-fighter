import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, RULES } from '../../src/sim/constants.js';
import { cpuInput } from '../../src/ai/cpu.js';
import { step } from '../../src/sim/step.js';
import { ROSTER_ORDER } from '../../src/data/roster.js';
import { GLORY } from '../../src/data/glory.js';
import { STATUS } from '../../src/sim/status.js';
import { padToInput } from '../../src/input/gamepad.js';
import { newFight, place, run, runCollect, tap, HP } from '../helpers/sim.js';

// La Trasfigurazione: three seconds of standing still, and the next blow is worth half as much again.
const BOTH = IN.HEAVY | IN.LOW_HEAVY, far = (opts) => place(newFight(opts), 200, 800);
const still = (f) => f.action === 'attack' && f.moveId === 'glory';
function charged(opts) { const s = far(opts); tap(s, BOTH); run(s, GLORY.startup + 1); assert.equal(s.fighters[0].status.charged, 1); return s; }

test('everybody has it: he stands still for three seconds, then it is said once, and he is free', () => {
  for (const id of ROSTER_ORDER) {
    const s = far({ chars: [id, 'gesu'] }), [f] = s.fighters, { x } = f, said = []; tap(s, BOTH); assert.ok(still(f), id); let n = 0;
    while (still(f)) { assert.equal(f.status.charged, 0); run(s, 1); said.push(...s.events); n += 1; }
    assert.equal(n, GLORY.startup, id); assert.deepEqual([f.action, f.x, f.status.charged], ['idle', x, 1]); assert.deepEqual(said.filter((e) => e.type === 'charged'), [{ type: 'charged', idx: 0 }]);
  }
});
test('the two buttons need not come on the same tick, in any order; on the pad it is R2; and with a direction, or crouched, or in the air, they are the two blows that they always were', () => {
  for (const [a, b] of [[IN.HEAVY, IN.LOW_HEAVY], [IN.LOW_HEAVY, IN.HEAVY]]) {
    const s = far(); tap(s, a); run(s, RULES.THROW_WINDOW - 1); tap(s, b); run(s, 1); assert.ok(still(s.fighters[0]));
    const t = far(); tap(t, a); run(t, RULES.THROW_WINDOW + 4); tap(t, b); run(t, 60); assert.ok(!still(t.fighters[0]), 'too late');
  }
  assert.equal(padToInput({ connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 7, value: i === 7 ? 1 : 0 })) }).pulses, BOTH);
  for (const held of [IN.LEFT, IN.RIGHT, IN.DOWN]) { const s = far(); run(s, 3, held); tap(s, held | BOTH); assert.ok(!still(s.fighters[0]) && s.fighters[0].action === 'attack', String(held)); }
  const s = far(); tap(s, IN.UP); run(s, 12); tap(s, BOTH); assert.ok(!still(s.fighters[0]));
});
test('whatever he does before the end it is lost, and it is done at once: a step, a guard, a blow', () => {
  for (const [input, action] of [[IN.RIGHT, 'walkF'], [IN.LEFT, 'walkB'], [IN.DOWN, 'crouch'], [IN.LIGHT, 'attack'], [IN.SPECIAL, 'attack']]) {
    const s = far(), [f] = s.fighters; tap(s, BOTH); run(s, GLORY.startup - 5); assert.ok(still(f)); tap(s, input); assert.equal(f.action, action); assert.ok(!still(f)); run(s, 60, input & (IN.LEFT | IN.RIGHT | IN.DOWN)); assert.equal(f.status.charged, 0);
  }
  const s = place(newFight(), 700, 780), [, o] = s.fighters; tap(s, 0, BOTH); run(s, 5); tap(s, IN.LIGHT); while (still(o)) run(s, 1); assert.equal(o.action, 'hitstun'); run(s, 200); assert.equal(o.status.charged, 0, 'a blow takes it');
});
test('the next blow that lands is worth half as much again, and only that one; one that is guarded or misses does not spend it', () => {
  const loses = (s, input, guard = 0) => { const [, o] = s.fighters, { hp } = o; run(s, 1, input, guard); run(s, 45, 0, guard); return hp - o.hp; }, near = (s) => place(s, 700, 780);
  const plain = loses(near(newFight()), IN.HEAVY), s = near(charged()), [f] = s.fighters;
  const miss = charged(); loses(miss, IN.HEAVY); assert.equal(miss.fighters[0].status.charged, 1, 'nobody was there');
  assert.ok(loses(s, IN.HEAVY, IN.RIGHT) < plain); assert.equal(f.status.charged, 1, 'he has guarded it'); near(s); run(s, 30);
  assert.equal(loses(near(s), IN.HEAVY), Math.floor((plain * STATUS.charged.deals) / 100)); assert.equal(f.status.charged, 0); run(s, 60); assert.equal(loses(near(s), IN.HEAVY), plain);
});
test('it does not go away with the time; a blow on him takes it, and so does the end of the round', () => {
  const s = charged(), [f] = s.fighters; run(s, 600); assert.equal(f.status.charged, 1); place(s, 700, 780); tap(s, 0, IN.LIGHT); while (f.action !== 'hitstun') run(s, 1); assert.equal(f.status.charged, 0);
  const t = charged(); t.fighters[1].hp = 0; while (t.round === 1) run(t, 1); assert.equal(t.fighters[0].status.charged, 0);
});
test('the round is decided while he stands still: he has nothing of it, and it is not said', () => {
  const s = far(), [f] = s.fighters; s.wins = [1, 0]; s.fighters[1].hp = 1; tap(s, BOTH); s.timer = GLORY.startup - 5; const all = []; while (s.phase !== 'matchEnd') { all.push(...runCollect(s, 1)); if (f.action === 'idle') assert.notEqual(s.phase, 'fight'); }
  assert.equal(s.result.winner, 0); assert.equal(f.action, 'idle'); assert.equal(f.status.charged, 0); assert.ok(!all.some((e) => e.type === 'charged'));
});
test('the computer: the better it plays the more often it begins, only with room; it stays as long as nobody comes, and goes for who stands still', () => {
  const begins = (level) => { let n = 0; for (let seed = 1; seed <= 12; seed++) { const s = place(newFight({ cpu: [level, null], seed }), 100, 900); for (let i = 0; i < 400; i++) { step(s, [cpuInput(s, 0), 0]); s.fighters[1].x = Math.min(900, s.fighters[0].x + 600); n += still(s.fighters[0]) && s.fighters[0].actionTick === 1; } } return n; };
  const all = ['chierichetto', 'parroco', 'inquisitore'].map(begins); assert.ok(all[0] < all[1] && all[1] <= all[2] && all[2] > 0, String(all));
  let ends = 0; for (let seed = 1; seed <= 10; seed++) { const s = place(newFight({ cpu: ['parroco', null], seed }), 200, 800); tap(s, BOTH); for (let i = 0; i < GLORY.startup + 1; i++) step(s, [cpuInput(s, 0), 0]); ends += s.fighters[0].status.charged; } assert.equal(ends, 10, 'nobody has come');
  for (let seed = 1; seed <= 10; seed++) { const s = place(newFight({ cpu: ['parroco', null], seed }), 300, 800), [f, o] = s.fighters; tap(s, 0, BOTH); const ev = []; for (let i = 0; i < GLORY.startup; i++) { step(s, [cpuInput(s, 0), 0]); ev.push(...s.events); } assert.ok(f.x > 420 || ev.some((e) => e.type === 'hit') || !still(o), `seed ${seed}: ${f.x}`); }
});
