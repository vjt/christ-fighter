import test from 'node:test';
import assert from 'node:assert/strict';
import { cpuInput } from '../../src/ai/cpu.js';
import { getChar, ROSTER_ORDER } from '../../src/data/roster.js';
import { castDoubles, castOf } from '../../src/render/figures/cast.js';
import { createMotion } from '../../src/render/motion.js';
import { IN, STAGE } from '../../src/sim/constants.js';
import { doublesOf, doubleX } from '../../src/sim/doubles.js';
import { getMove } from '../../src/sim/moves.js';
import { step } from '../../src/sim/step.js';
import { HP, newFight, place, run, runCollect, tap } from '../helpers/sim.js';

// La Moltiplicazione: Gesù, back and special. There are three of him, and one is true.
const { moltiplica } = getChar('gesu').moves, { startup, active, recovery, doubles: { apart, life } } = moltiplica, CALL = IN.SPECIAL | IN.LEFT;
const called = (other = 'babbo', x0 = 500, x1 = 1000, opts = {}) => { const s = run(place(newFight({ chars: ['gesu', other], ...opts }), x0, x1), 1); tap(s, x0 < x1 ? CALL : IN.SPECIAL | IN.RIGHT); assert.equal(s.fighters[0].moveId, 'moltiplica'); return run(s, startup); };
const with3 = (x0, x1, dxs, chars = ['gesu', 'babbo'], opts = {}) => { const s = run(place(newFight({ chars, ...opts }), x0, x1), 1); for (const dx of dxs) s.doubles.push({ owner: 0, dx, life }); return s; };

test('two of them come out, one step from each other; where the true one is among the three is a roll, and there is always room for them on his side of the other one', () => {
  const seen = new Set(); for (let seed = 1; seed <= 40; seed++) for (const [x0, x1] of [[500, 1000], [1000, 500]]) {
    const s = called('babbo', x0, x1, { seed }), [f, o] = s.fighters, way = Math.sign(x1 - x0), at = [0, ...s.doubles.map((d) => d.dx * way)].sort((a, b) => a - b); assert.equal(s.doubles.length, 2); assert.deepEqual([at[1] - at[0], at[2] - at[1]], [apart, apart]);
    seen.add(at.indexOf(0)); for (const d of s.doubles) { assert.equal(d.owner, 0); assert.ok((o.x - doubleX(s, d)) * way > 0); } assert.equal(f.x, x0);
  }
  assert.deepEqual([...seen].sort(), [0, 1, 2]);
  const near = called('babbo', 500, 600); assert.deepEqual(near.doubles.map((d) => d.dx), [-apart, -2 * apart], 'close to him there is room only behind');
});
test('a double is its owner somewhere else: it walks, jumps and turns with him, stops at the walls, stands in nobody\'s way, and is over after its time or with the round', () => {
  const s = with3(400, 900, [-105, 105]), [f, o] = s.fighters; for (let i = 0; i < 40; i++) { run(s, 1, i < 20 ? IN.RIGHT : IN.UP); assert.deepEqual(s.doubles.map((d) => doubleX(s, d) - f.x), [-105, 105]); }
  while (f.x > STAGE.WALL_L + 50) run(s, 1, IN.LEFT); assert.equal(doubleX(s, s.doubles[0]), STAGE.WALL_L); const t = with3(500, 700, [105]), free = with3(500, 700, []); run(t, 12, 0, IN.LEFT); run(free, 12, 0, IN.LEFT); assert.equal(t.fighters[1].x, free.fighters[1].x);
  const u = with3(400, 1200, [-105, 105]), gone = runCollect(u, life + 5).filter((e) => e.type === 'undouble'); assert.equal(gone.length, 2); assert.equal(u.doubles.length, 0); assert.equal(o.hp, HP(s, 1));
  const v = with3(400, 1200, [105]); v.timer = 1; while (v.round === 1 && v.phase !== 'matchEnd') run(v, 1); assert.equal(v.doubles.length, 0);
});
test('the first blow that touches one takes it away and goes on: it may strike him on the same tick, or later; it costs nobody anything', () => {
  const s = with3(400, 600, [105]), [f, o] = s.fighters; tap(s, 0, IN.HEAVY); const all = runCollect(s, 30); assert.deepEqual(all.filter((e) => e.type === 'undouble').map((e) => [e.idx, e.x]), [[0, 505]]); assert.ok(!all.some((e) => e.type === 'hit')); assert.deepEqual([f.hp, o.meter, s.hitstop], [HP(s, 0), 0, 0]);
  const t = with3(500, 600, [-20]); tap(t, 0, IN.HEAVY); const both = runCollect(t, 20); assert.ok(both.some((e) => e.type === 'hit' && e.damage > 0)); assert.ok(both.some((e) => e.type === 'undouble'));
  const g = with3(300, 520, [105], ['gesu', 'bue']); tap(g, 0, IN.SPECIAL | IN.RIGHT); const grabbed = runCollect(g, 60); assert.ok(grabbed.some((e) => e.type === 'undouble') && !grabbed.some((e) => e.type === 'hit'), 'a grab takes hold of nothing');
});
test('a projectile is spent on one, and not when he would let it through', () => {
  const s = with3(400, 900, [105, 210]); tap(s, 0, IN.SPECIAL); while (!s.projectiles.length) run(s, 1); while (s.projectiles.length) run(s, 1); assert.deepEqual(s.doubles.map((d) => d.dx), [105]); assert.equal(s.fighters[0].hp, HP(s, 0));
  const meets = (does) => { const t = with3(400, 900, [105]); tap(t, 0, IN.SPECIAL); while (!t.projectiles.length) run(t, 1); t.projectiles[0].x = 515; Object.assign(t.fighters[0], does); run(t, 1); return [t.doubles.length, t.projectiles.length]; };
  assert.deepEqual(meets({}), [0, 0]); assert.deepEqual(meets({ action: 'attack', moveId: 'acque', actionTick: getChar('gesu').moves.acque.startup }), [1, 1]);
});
test('when he is hit all of them go, and when he is taken; not when he guards', () => {
  const s = with3(500, 590, [-200, -300]); tap(s, 0, IN.LIGHT); const all = runCollect(s, 8); assert.ok(all.some((e) => e.type === 'hit')); assert.equal(s.doubles.length, 0); assert.equal(all.filter((e) => e.type === 'undouble').length, 2);
  const t = with3(500, 590, [-200]); tap(t, IN.LEFT, IN.LIGHT); assert.ok(runCollect(t, 8, IN.LEFT).some((e) => e.blocked)); assert.equal(t.doubles.length, 1);
  const u = with3(500, 580, [-200]); tap(u, 0, IN.LIGHT | IN.LOW_LIGHT); while (u.fighters[0].action !== 'held') run(u, 1); assert.equal(u.doubles.length, 0);
});
test('he is open while he calls them, for as long as it is said; called again, the new ones take the place of the old', () => {
  const s = called(); assert.equal(s.fighters[0].action, 'attack'); run(s, active + recovery - 1); assert.equal(s.fighters[0].action, 'attack'); run(s, 1); assert.equal(s.fighters[0].action, 'idle');
  const old = s.doubles.slice(); tap(s, CALL); const all = runCollect(s, startup); assert.equal(s.doubles.length, 2); assert.ok(s.doubles.every((d) => !old.includes(d))); assert.equal(all.filter((e) => e.type === 'undouble').length, 2, 'the old ones are seen to go');
});
test('the light over his head is on the true one, also after his Resurrezione; the doubles have no light, no gold and no wound', () => {
  const s = with3(400, 700, [-105, 105]), motion = createMotion(); s.fighters[0].carisma.used = true; s.fighters[0].status.charged = 1; const poses = s.fighters.map((f) => motion.pose(s, f, getChar(f.charId))), cast = castOf(s, s.fighters, poses, { flash: () => '#ffffff' }), two = castDoubles(s, cast);
  assert.equal(cast[0].halo, true); assert.equal(two.length, 2); for (const one of two) { assert.deepEqual([one.halo, one.gold, one.glow, one.flash, one.pale, one.of], [false, false, 0, null, true, 0]); assert.equal(one.bones, cast[0].bones); assert.equal(one.body.x, one.f.x); }
  assert.deepEqual(two.map((one) => one.f.x), [400, 400], 'they come out of him'); for (const d of s.doubles) d.life -= 30; assert.deepEqual(castDoubles(s, cast).map((one) => one.f.x), [295, 505]); s.doubles = []; assert.equal(castOf(s, s.fighters, poses)[0].halo, false);
});
test('a scene of a finisher asks for one more of him: it is there at once, the other way round, pale, and has nothing in its hand; who is not drawn has none', () => {
  const s = newFight({ chars: ['gesu', 'babbo'] }), motion = createMotion(), actors = s.fighters.map((f) => ({ ...f, twin: f.idx ? null : 900 })), poses = actors.map((f) => motion.pose(s, f, getChar(f.charId))), cast = castOf(s, actors, poses), [one, ...more] = castDoubles(s, cast);
  assert.deepEqual([more.length, one.of, one.other, one.f.x, one.body.x, one.f.facing, one.body.facing, one.pale, one.halo, one.tool], [0, 0, true, 900, 900, -actors[0].facing, -cast[0].body.facing, true, false, null]); assert.equal(one.bones, cast[0].bones); assert.equal(cast[0].f.x, actors[0].x, 'he is where he was');
  actors[0].hidden = true; assert.deepEqual(castDoubles(s, castOf(s, actors, poses)), []);
});
test('the computer calls them from afar, and never while they are there', () => {
  let n = 0; for (let seed = 1; seed <= 12; seed++) { const s = place(newFight({ chars: ['gesu', 'babbo'], cpu: ['inquisitore', null], seed }), 300, 1300); for (let i = 0; i < 500; i++) { const there = doublesOf(s, 0).length; step(s, [cpuInput(s, 0), 0]); if (s.events.some((e) => e.type === 'swing' && e.move === 'moltiplica')) { n += 1; assert.equal(there, 0); } } }
  assert.ok(n >= 3, String(n));
});
test('the computer takes a double for him, the better it plays the less often; it strikes it, and then it knows', () => {
  const fooled = (level) => { let n = 0; for (let seed = 1; seed <= 100; seed++) { const s = with3(300, 700, [105, 210], ['gesu', 'babbo'], { cpu: [null, level], seed }), [f, o] = s.fighters; let took = false; for (let i = 0; i < 240 && s.doubles.length && f.hp === HP(s, 0); i++) { step(s, [0, cpuInput(s, 1)]); took ||= !!o.ai.fooled; } n += took; if (!s.doubles.length) { step(s, [0, cpuInput(s, 1)]); assert.equal(o.ai.fooled, null); } } return n; };
  const [a, b, c] = ['chierichetto', 'parroco', 'inquisitore'].map(fooled); assert.ok(a > b && b > c && c > 5, `${a} ${b} ${c}`);
  // how many of 40 strike at once: with a double in front of them and him far away, and with him in front of them and the double far away
  const strike = (x0, x1, dx, fooled) => { let n = 0; for (let seed = 1; seed <= 40; seed++) { const s = with3(x0, x1, [dx], ['gesu', 'babbo'], { cpu: [null, 'parroco'], seed }), o = s.fighters[1]; cpuInput(s, 1); o.ai.fooled = fooled; let blow = false; for (let t = 0; t < 30; t++) { step(s, [0, cpuInput(s, 1)]); blow ||= o.action === 'attack' && getMove(o).kind === 'normal'; } n += blow; } return n; };
  assert.equal(strike(200, 600, 300, 0), 0); assert.ok(strike(200, 600, 300, 300) > 3); assert.equal(strike(600, 700, -300, -300), 0); assert.ok(strike(600, 700, -300, 0) > 8);
});
test('the computer that has taken a double for him knows him when he strikes it, and not when it has guarded', () => {
  for (const guard of [0, IN.RIGHT]) {
    const s = with3(600, 700, [-250], ['gesu', 'babbo'], { cpu: [null, 'chierichetto'] }), [, o] = s.fighters; cpuInput(s, 1); o.ai.fooled = -250; let blow = null;
    for (let t = 0; t < 20 && !blow; t++) { step(s, [t ? 0 : IN.LIGHT, guard]); cpuInput(s, 1); blow = s.events.find((e) => e.type === 'hit'); assert.equal(o.ai.fooled, blow && !guard ? 0 : -250, `tick ${t}`); }
    assert.equal(blow.blocked, !!guard); assert.equal(s.doubles.length, 1); run(s, 30); cpuInput(s, 1); assert.equal(o.ai.fooled, guard ? -250 : 0);
  }
});
test('nobody else has any', () => { for (const id of ROSTER_ORDER) for (const [name, m] of Object.entries(getChar(id).moves)) assert.equal(!!m.doubles, id === 'gesu' && name === 'moltiplica'); });
