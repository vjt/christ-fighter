import test from 'node:test';
import assert from 'node:assert/strict';
import { getChar } from '../../src/data/roster.js';
import { IN, STAGE } from '../../src/sim/constants.js';
import { createMatch } from '../../src/sim/match.js';
import { step } from '../../src/sim/step.js';
import { callCarisma, gaugeOf } from '../../src/sim/carismi/index.js';
import pacco from '../../src/sim/carismi/pacco.js';
import { newFight, run, tap, place, HP, runCollect } from '../helpers/sim.js';

const lethal = () => { const s = place(newFight(), 400, 500); s.fighters[1].hp = 20; return s; };

test('lethal hit: Gesu starts rising', () => {
  const s = lethal(); const [, f1] = s.fighters;
  const ev = [...runCollect(s, 1, IN.LIGHT), ...runCollect(s, 4)];
  assert.equal(s.phase, 'fight'); assert.equal(f1.hp, 0);
  assert.equal(f1.action, 'risorge'); assert.ok(f1.carisma.used);
  assert.ok(ev.some((e) => e.type === 'resurrection' && e.stage === 0));
});
test('he rises to 250 and becomes idle; the timer waits', () => {
  const s = lethal(); const [, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 4);
  const t = s.timer;
  run(s, 5); run(s, 120);
  assert.equal(f1.hp, 250);
  run(s, 30);
  assert.equal(f1.action, 'idle');
  assert.equal(s.timer, t);
});
test('the shove', () => {
  const s = lethal();
  tap(s, IN.LIGHT); run(s, 4); run(s, 5); run(s, 120);
  run(s, 12);
  assert.equal(s.fighters[0].x, 322);
});
test('invulnerable while down and for 30 ticks after', () => {
  const s = lethal(); const [f0, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 4); run(s, 5);
  const blows = [];
  for (let i = 0; i < 150; i++) { // a blow every 12 ticks, from where it would reach him
    place(s, 400, 500); f0.vx = 0;
    if (f0.action === 'idle') blows.push(s.tick);
    tap(s, f0.action === 'idle' ? IN.LIGHT : 0);
    assert.ok(!s.events.some((e) => e.type === 'hit'), `hit ${i} ticks into the resurrection`);
  }
  assert.ok(blows.length >= 8, `${blows.length} blows`);
  while (f0.action !== 'idle') run(s, 1);
  place(s, 400, 500); f0.vx = 0;
  const hp = f1.hp;
  tap(s, IN.LIGHT); run(s, 8);
  assert.equal(f1.hp, hp);
  run(s, 40); place(s, 400, 500); f0.vx = 0; run(s, 5);
  tap(s, IN.LIGHT); run(s, 4);
  assert.ok(f1.hp < hp);
});
test('the second death is final', () => {
  const s = lethal(); const [, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 4); run(s, 5); run(s, 150); run(s, 40);
  place(s, 400, 500); s.fighters[0].vx = 0; f1.hp = 10;
  run(s, 10); tap(s, IN.LIGHT); run(s, 5);
  assert.equal(s.phase, 'ko');
});
test('once per match, a new match resets it', () => {
  const s = lethal(); const [, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 4); run(s, 5); run(s, 150); run(s, 40);
  f1.hp = 0; run(s, 1);
  assert.equal(s.phase, 'ko');
  assert.equal(createMatch().fighters[1].carisma.used, false);
});
test('time-up does not trigger it', () => {
  const s = newFight(); s.timer = 1; s.fighters[1].hp = 100;
  run(s, 2);
  assert.equal(s.phase, 'timeup'); assert.equal(s.fighters[1].carisma.used, false);
});
test('double KO: Gesu rises, Babbo loses', () => {
  const s = place(newFight(), 400, 500);
  s.fighters[0].hp = 10; s.fighters[1].hp = 10;
  tap(s, IN.LIGHT, 0); tap(s, 0, IN.LIGHT); run(s, 3);
  assert.equal(s.phase, 'ko'); assert.equal(s.roundWinner, 1);
});
test('Babbo has no such hook', () => {
  const s = newFight();
  assert.equal(callCarisma(s, s.fighters[0], 'noSuchHook'), undefined);
});

test('a round that ends while he rises: the next one starts clean, the resurrection stays spent', () => {
  const s = place(newFight(), 400, 500);
  s.fighters[0].hp = 10; s.fighters[1].hp = 10;
  tap(s, IN.LIGHT, 0); tap(s, 0, IN.LIGHT); run(s, 3);
  assert.equal(s.phase, 'ko'); assert.ok(s.fighters[1].carisma.rising > 0);
  while (s.phase !== 'fight') run(s, 1);
  assert.equal(s.round, 2);
  const f1 = s.fighters[1], t = s.timer;
  assert.equal(f1.carisma.rising, 0); assert.equal(f1.carisma.used, true);
  run(s, 160);
  assert.equal(f1.hp, HP(s, 1)); assert.equal(s.timer, t - 160);
  f1.hp = 0; run(s, 1);
  assert.equal(s.phase, 'ko');
});

// What a Carisma may be told, and what it may change: tried on that of Babbo Natale, who has none of these.
const withHooks = (hooks, f) => { Object.assign(pacco, hooks); try { return f(); } finally { for (const k of Object.keys(hooks)) delete pacco[k]; } };
const two = (x, chars = ['babbo', 'babbo']) => run(place(newFight({ chars }), 500, 500 + x), 1);
test('it is told of each blow that its fighter takes, guarded or not, of a throw too, when all of the tick are dealt; not of what armor takes', () => {
  const said = [];
  withHooks({ onStruck: (state, f, damage, blocked) => said.push([f.idx, damage, blocked, ...state.fighters.map((o) => HP(state, o.idx) - o.hp)]) }, () => {
    let s = two(120); run(s, 12, IN.LIGHT); assert.deepEqual(said.splice(0), [[1, 30, false, 0, 30]]);
    s = two(120); run(s, 12, IN.LIGHT, IN.LIGHT); assert.deepEqual(said.splice(0).sort(), [[0, 30, false, 30, 30], [1, 30, false, 30, 30]]);
    s = two(120); run(s, 1, IN.HEAVY, IN.RIGHT); run(s, 14, 0, IN.RIGHT); assert.deepEqual(said.splice(0), [[1, 0, true, 0, 0]]);
    s = two(120); run(s, 1, IN.LIGHT | IN.LOW_LIGHT); run(s, 40); assert.equal(said.length, 1); const [[idx, damage, blocked]] = said.splice(0); assert.ok(idx === 1 && damage > 50 && !blocked);
    s = two(110, ['giuseppe', 'babbo']); run(s, 1, 0, IN.LIGHT); run(s, 12); assert.deepEqual(said, [], 'nor of what he gives');
    s = two(110, ['babbo', 'giuseppe']); run(s, 1, 0, IN.SPECIAL); run(s, 2); run(s, 1, IN.LIGHT); assert.ok(runCollect(s, 6).some((e) => e.armored)); assert.deepEqual(said, []);
  });
});
test('two who strike each other on the same tick strike as they were before it, whoever is player 1', () => {
  withHooks({ onStruck: (state, f) => { f.carisma.angry = true; }, deals: (state, f) => (f.carisma.angry ? 150 : 100) }, () => {
    const s = two(120); run(s, 12, IN.LIGHT, IN.LIGHT); assert.deepEqual(s.fighters.map((f) => HP(s, f.idx) - f.hp), [30, 30]); assert.ok(s.fighters.every((f) => f.carisma.angry));
    while (!s.fighters.every((f) => f.action === 'idle')) run(s, 1);
    place(s, 500, 620); run(s, 12, IN.LIGHT); assert.equal(HP(s, 1) - s.fighters[1].hp, 30 + 45);
  });
});
test('it changes what his blows take off, with one rounding, and how fast he walks, both ways', () => {
  withHooks({ deals: (state, f) => (f.idx === 0 ? 125 : 100), hurry: (state, f) => (f.idx === 0 ? 2 : 0) }, () => {
    const s = two(120), { walkF, walkB } = getChar('babbo').stats; run(s, 12, IN.LIGHT); assert.equal(HP(s, 1) - s.fighters[1].hp, 37, '30 and a quarter, 37.5');
    const walk = (i, bits) => { const t = two(600), { x } = t.fighters[i]; run(t, 10, i ? 0 : bits, i ? bits : 0); return Math.abs(t.fighters[i].x - x); };
    assert.deepEqual([walk(0, IN.RIGHT), walk(0, IN.LEFT), walk(1, IN.LEFT), walk(1, IN.RIGHT)], [walkF + 2, walkB + 2, walkF, walkB].map((units) => 10 * units));
  });
});
test('of what is thrown at him it may let a part through, and then he does not flinch; not of a blow, not of what he guards, not of what would be his end', () => {
  withHooks({ shrugs: (state, f) => (f.idx === 1 && f.action === 'idle' ? 40 : undefined) }, () => {
    const { regalo, L1 } = getChar('babbo').moves, thrown = (set) => { const s = two(400); set?.(s.fighters[1]); run(s, 1, IN.SPECIAL); return [s, runCollect(s, 80).filter((e) => e.type === 'hit')]; };
    const [s, [e, ...more]] = thrown(); assert.deepEqual([e.damage, e.armored, more.length, s.fighters[1].action, s.fighters[1].armorUsed], [Math.floor((regalo.projectile.damage * 40) / 100), true, 0, 'idle', 0]); assert.equal(HP(s, 1) - s.fighters[1].hp, e.damage);
    const [t, [last]] = thrown((f) => { f.hp = regalo.projectile.damage; }); assert.deepEqual([last.armored, t.fighters[1].hp], [undefined, 0]);
    const near = two(120), [blow] = runCollect(near, 12, IN.LIGHT).filter((x) => x.type === 'hit'); assert.deepEqual([blow.damage, blow.armored], [L1.damage, undefined]);
    const g = place(two(200), STAGE.WALL_R - 200, STAGE.WALL_R); run(g, 1, IN.SPECIAL, IN.RIGHT); assert.deepEqual(runCollect(g, 80, 0, IN.RIGHT).filter((x) => x.type === 'hit').map((x) => [x.blocked, x.damage]), [[true, regalo.projectile.chip]]);
  });
});
test('who has nothing that fills shows nothing', () => { const s = newFight(); assert.deepEqual(s.fighters.map((f) => gaugeOf(s, f)), [null, null]); });
