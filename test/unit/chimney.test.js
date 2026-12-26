import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, STAGE } from '../../src/sim/constants.js';
import { cpuInput } from '../../src/ai/cpu.js';
import { getChar, ROSTER_ORDER } from '../../src/data/roster.js';
import { hurtbox } from '../../src/sim/boxes.js';
import { isGone } from '../../src/sim/moves.js';
import { step } from '../../src/sim/step.js';
import { newFight, place, run, runCollect, tap, HP } from '../helpers/sim.js';

// Babbo, back and special: down one chimney and up another, behind the other one. It hurts nobody.
const { startup, active, recovery, gone: [FROM, TO] } = getChar('babbo').moves.comignolo, DOWN = IN.SPECIAL | IN.LEFT, OPEN = startup + active;
function down(other = 'gesu', x0 = 400, x1 = 600, opts = {}) { const s = run(place(newFight({ chars: ['babbo', other], ...opts }), x0, x1), 1); tap(s, x0 < x1 ? DOWN : IN.SPECIAL | IN.RIGHT); assert.equal(s.fighters[0].moveId, 'comignolo'); return s; }
const until = (s, tick, a = 0, b = 0) => { while (s.fighters[0].actionTick < tick) run(s, 1, a, b); return s; };

test('he comes up on the other side of anybody, near him and turned to him, from either side; it is said once, and he costs nobody anything', () => {
  for (const other of ROSTER_ORDER) for (const [x0, x1] of [[400, 600], [700, 420]]) {
    const s = down(other, x0, x1), [f, o] = s.fighters, way = Math.sign(x1 - x0), said = []; for (let i = 0; i < OPEN + recovery + 2; i++) { run(s, 1); said.push(...s.events); if (i === TO - 1) assert.deepEqual([Math.sign(f.x - o.x), f.facing], [way, -way], other); }
    const near = (getChar('babbo').stats.w + getChar(other).stats.w) / 2; assert.ok(Math.abs(f.x - o.x) >= near && Math.abs(f.x - o.x) < near + 20, `${other}: ${Math.abs(f.x - o.x)}`); assert.equal(o.facing, way); assert.equal(f.action, 'idle');
    assert.deepEqual(said.filter((e) => e.type === 'comeUp'), [{ type: 'comeUp', idx: 0 }]); assert.deepEqual([o.hp, o.meter], [HP(s, 1), 0]);
  }
});
test('it is where the other one is by then that counts; in a corner there is no room behind him, and he comes up in front', () => {
  const s = down('gesu', 400, 600); until(s, TO, 0, IN.RIGHT); assert.ok(s.fighters[1].x > 700); assert.ok(s.fighters[0].x > s.fighters[1].x);
  for (const [x0, x1] of [[STAGE.WALL_R - 300, STAGE.WALL_R], [STAGE.WALL_L + 300, STAGE.WALL_L]]) { const t = down('gesu', x0, x1), [f, o] = t.fighters; until(t, TO); assert.equal(o.x, x1); assert.equal(Math.sign(o.x - f.x), Math.sign(x1 - x0)); assert.equal(f.facing, Math.sign(x1 - x0)); assert.ok(f.x >= STAGE.WALL_L && f.x <= STAGE.WALL_R); }
});
test('while he is gone nothing touches him, and he is in nobody\'s way; before it, and after it, everything does', () => {
  for (let tick = 0; tick < OPEN + recovery; tick++) { const s = down(); until(s, tick); const [f] = s.fighters, away = tick >= FROM && tick <= TO; assert.equal(isGone(f), away, String(tick)); assert.equal(hurtbox(f, getChar('babbo')) === null, away, String(tick)); }
  const s = down('gesu', 480, 600), [f, o] = s.fighters; until(s, FROM); run(s, 20, 0, IN.LEFT); assert.ok(o.x < f.x + 60 && f.x === 480, `he walks where the other one was: ${o.x}`);
  const blow = (at) => { const t = down('gesu', 500, 590); until(t, at); tap(t, 0, IN.LIGHT); run(t, 8); return HP(t, 0) - t.fighters[0].hp; }; assert.ok(blow(1) > 0, 'he was going down'); assert.equal(blow(FROM + 3), 0);
  const t = down('gesu', 500, 590); until(t, OPEN - 1); run(t, 1); tap(t, 0, IN.HEAVY); run(t, 14); assert.ok(t.fighters[0].hp < HP(t, 0), 'he is open'); assert.equal(t.fighters[1].facing, 1);
  const p = place(newFight({ chars: ['babbo', 'gesu'] }), 300, 700); tap(p, 0, IN.SPECIAL); while (!p.projectiles.length || p.projectiles[0].x > 480) run(p, 1); tap(p, DOWN); const all = runCollect(p, 60); assert.ok(!all.some((e) => e.type === 'hit')); assert.ok(p.fighters[0].x > p.fighters[1].x);
});
test('two of them at once: each comes up where the other one was looking from, alike for both', () => {
  const s = place(newFight({ chars: ['babbo', 'babbo'] }), 400, 600), [a, b] = s.fighters; tap(s, DOWN, IN.SPECIAL | IN.RIGHT); assert.ok(a.moveId === 'comignolo' && b.moveId === 'comignolo'); run(s, TO); assert.equal(a.x + b.x, 1000); assert.ok(a.x > b.x); assert.deepEqual([a.facing, b.facing], [-1, 1]); assert.equal(a.action, 'attack');
});
test('the time is up while he is gone: he comes up all the same', () => {
  const s = down(); s.timer = 10; run(s, 30); assert.equal(s.phase, 'timeup'); assert.ok(!isGone(s.fighters[0])); assert.ok(s.fighters[0].x > s.fighters[1].x);
});
test('the computer goes down before what flies at it; and waits for who is gone, to be on him when he comes up, the better it plays the more often', () => {
  let went = 0; for (let seed = 1; seed <= 20; seed++) { const s = place(newFight({ chars: ['babbo', 'gesu'], cpu: ['inquisitore', null], seed }), 300, 720); tap(s, 0, IN.SPECIAL); for (let i = 0; i < 60; i++) { step(s, [cpuInput(s, 0), 0]); if (s.fighters[0].moveId === 'comignolo' && s.fighters[0].actionTick === 1) went += 1; } } assert.ok(went >= 8, String(went));
  const taken = (level) => { let n = 0; for (let seed = 1; seed <= 40; seed++) { const s = down('gesu', 440, 600, { cpu: [null, level], seed }), [f, o] = s.fighters; while (f.moveId === 'comignolo') { step(s, [0, cpuInput(s, 1)]); if (isGone(f) && f.actionTick > FROM + 24 / 4) assert.notEqual([o.action, o.actionTick].join(), 'attack,0', 'at nobody'); } n += f.hp < HP(s, 0); } return n; };
  const [a, b, c] = ['chierichetto', 'parroco', 'inquisitore'].map(taken); assert.ok(a < b && b <= c && c >= 24, `${a} ${b} ${c}`);
});
