import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, RULES } from '../../src/sim/constants.js';
import { cpuInput } from '../../src/ai/cpu.js';
import { step } from '../../src/sim/step.js';
import { newFight, place, run, runCollect, tap, HP } from '../helpers/sim.js';

// Too much damage in a short time: he sees the stars, once a round.
const AT = (s, i = 1) => Math.ceil((HP(s, i) * RULES.DIZZY_PCT) / 100), near = (opts) => place(newFight(opts), 700, 780);
// The other one a blow away from it, and the blow.
function shaken(opts) { const s = near(opts); s.fighters[1].shock = AT(s); tap(s, IN.LIGHT); while (s.fighters[1].action !== 'hitstun') run(s, 1); return s; }
function dizzy(opts) { const s = shaken(opts); while (s.fighters[1].action === 'hitstun') run(s, 1); return s; }

test('what he takes adds up, and goes away by itself when the blows are over; what he guards, and poison, are not in it', () => {
  const s = near(), [, o] = s.fighters; tap(s, IN.LIGHT); run(s, 8); const { shock } = o; assert.equal(shock, HP(s, 1) - o.hp); assert.ok(shock > 0);
  while (o.action === 'hitstun') { assert.equal(o.shock, shock, 'not while the blow is on'); run(s, 1); }
  assert.equal(o.action, 'idle'); run(s, 9); assert.ok(o.shock >= shock - 11 && o.shock <= shock - 9, String(o.shock)); run(s, shock); assert.equal(o.shock, 0);
  o.status.poison = 60; run(s, 60); assert.ok(o.hp < HP(s, 1) - shock); assert.equal(o.shock, 0);
  const g = near(), [, d] = g.fighters; const hits = [...run(g, 1, IN.HEAVY, IN.RIGHT).events, ...runCollect(g, 30, 0, IN.RIGHT)].filter((e) => e.type === 'hit'); assert.deepEqual(hits.map((e) => e.blocked), [true]); assert.equal(d.shock, 0);
});
test('too much of it: when the blow is over he is dizzy, says so once, and no direction and no button does anything', () => {
  const s = shaken(), [, o] = s.fighters, { x } = o; const said = []; while (o.action !== 'dizzy') { run(s, 1); said.push(...s.events); }
  assert.deepEqual(said.filter((e) => e.type === 'dizzy'), [{ type: 'dizzy', idx: 1 }]); assert.deepEqual([o.stun, o.shock, o.dazed, o.comboHits], [RULES.DIZZY_TICKS, 0, true, 0]); run(s, 12); const at = o.x; assert.ok(at >= x);
  run(s, 20, 0, IN.LEFT | IN.UP); assert.deepEqual([o.action, o.x, o.y], ['dizzy', at, 0]); tap(s, 0, IN.SUPER | IN.HEAVY); assert.equal(o.action, 'dizzy');
});
test('thrown on the floor, he is dizzy when he is on his feet again', () => {
  const s = near(), [, o] = s.fighters; o.shock = AT(s); tap(s, IN.DOWN | IN.LOW_HEAVY); const ways = []; for (let i = 0; i < 200 && o.action !== 'dizzy'; i++) { run(s, 1); if (ways.at(-1) !== o.action) ways.push(o.action); }
  assert.deepEqual(ways.slice(-4), ['knockdown', 'down', 'getup', 'dizzy']);
});
test('left alone it lasts as long as it is said; each button that is pressed takes off some, held ones nothing, and none is a blow when he wakes', () => {
  const lasts = (inputs) => { const s = dizzy(), [a, o] = s.fighters; a.x = 200; let n = 0; while (o.action === 'dizzy') { run(s, 1, 0, inputs(n)); n += 1; } assert.ok(['idle', 'walkF'].includes(o.action), o.action); const { hp } = o; run(s, 10); assert.deepEqual([o.moveId, o.hp], [null, hp], 'nothing comes of it'); return n; };
  assert.equal(lasts(() => 0), RULES.DIZZY_TICKS); assert.equal(lasts(() => IN.LEFT), RULES.DIZZY_TICKS, 'a direction is no button');
  const every = 6, tapping = lasts((n) => (n % every ? 0 : IN.LIGHT)); assert.ok(tapping < 0.6 * RULES.DIZZY_TICKS, String(tapping)); assert.ok(lasts((n) => (n % every ? 0 : IN.LIGHT | IN.LOW_LIGHT)) < tapping, 'two at once are two');
});
test('what he presses wakes him also while everything stands still, in the flash of a super or in the stop of a blow', () => {
  const left = (still) => { const s = dizzy(), [a, o] = s.fighters; a.x = 200; run(s, 5); const { stun } = o; s[still] = 40; for (let i = 0; i < 40; i++) run(s, 1, 0, i % 4 ? 0 : IN.LIGHT); assert.equal(s[still], 0); return stun - o.stun; };
  for (const still of ['freeze', 'hitstop']) assert.equal(left(still), 10 * RULES.DIZZY_PRESS, still);
});
test('the time is up while he sees the stars, and he has won: he is himself again', () => {
  const s = dizzy(), [a, o] = s.fighters; s.wins = [0, 1]; a.x = 200; a.hp = 1; s.timer = 1; run(s, 1); assert.equal(s.phase, 'timeup'); while (s.phase !== 'matchEnd') run(s, 1); assert.equal(s.result.winner, 1); assert.equal(o.action, 'idle');
});
test('any blow ends it, whatever he holds, and begins a new combo; there is no second time in this round, and there is in the next', () => {
  const s = dizzy(), [, o] = s.fighters; run(s, 10); const { hp } = o; run(s, 1, IN.HEAVY, IN.RIGHT); while (o.action === 'dizzy') run(s, 1, 0, IN.RIGHT);
  assert.equal(o.action, 'hitstun'); assert.ok(o.hp < hp); assert.equal(o.comboHits, 1); o.shock = AT(s) + 500; const all = runCollect(s, 200); assert.deepEqual([all.some((e) => e.type === 'dizzy'), o.action], [false, 'idle']);
  o.hp = 0; while (s.round === 1) run(s, 1); assert.deepEqual([o.dazed, o.shock], [false, 0]);
});
test('a throw takes him, and nobody is dizzy when the round is decided', () => {
  const s = dizzy(), [a, o] = s.fighters; run(s, 12); a.x = o.x - 60; tap(s, IN.LIGHT | IN.LOW_LIGHT); while (o.action === 'dizzy') run(s, 1); assert.equal(o.action, 'held');
  const t = shaken(); t.timer = 1; const all = runCollect(t, 60); assert.ok(all.some((e) => e.type === 'roundEnd')); assert.ok(!all.some((e) => e.type === 'dizzy'));
});
test('the computer wakes sooner the better it plays, and goes straight at who is dizzy', () => {
  const wakes = (level) => { let n = 0; for (let seed = 1; seed <= 20; seed++) { const s = dizzy({ cpu: [null, level], seed }); s.fighters[0].x = 200; while (s.fighters[1].action === 'dizzy') { step(s, [0, cpuInput(s, 1)]); n += 1; } } return n / 20; };
  const [a, b, c] = ['chierichetto', 'parroco', 'inquisitore'].map(wakes); assert.ok(a > b && b > c && a < RULES.DIZZY_TICKS, `${a} ${b} ${c}`);
  for (let seed = 1; seed <= 20; seed++) { const s = dizzy({ cpu: ['parroco', null], seed }), [f, o] = s.fighters; f.x = o.x - 400; let struck = false, back = false; for (let i = 0; i < 118 && !struck; i++) { step(s, [cpuInput(s, 0), 0]); back ||= f.action === 'walkB'; struck ||= o.action !== 'dizzy'; } assert.ok(!back, `seed ${seed}: he steps back`); assert.ok(f.x > o.x - 200, `seed ${seed}: he is there`); }
});
