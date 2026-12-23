import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { getChar, ROSTER_ORDER } from '../../src/data/roster.js';
import { newFight, run, tap, place, HP, runCollect } from '../helpers/sim.js';

const near = () => place(newFight(), 400, 500);

test('a hit gives 30 and 18', () => {
  const s = near(); const [f0, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 4);
  assert.equal(f0.meter, 30); assert.equal(f1.meter, 18);
});
test('a blocked hit gives 8 and 8', () => {
  const s = near(); const [f0, f1] = s.fighters;
  tap(s, IN.LIGHT, IN.RIGHT); run(s, 4, 0, IN.RIGHT);
  assert.equal(f0.meter, 8); assert.equal(f1.meter, 8);
});
test('the third hit of the string gives 40 and 24', () => {
  const s = near(); const [f0, f1] = s.fighters;
  tap(s, IN.LIGHT); run(s, 5); tap(s, IN.LIGHT); run(s, 12); tap(s, IN.LIGHT); run(s, 12);
  assert.equal(f1.comboHits, 3);
  assert.equal(f0.meter, 30 + 30 + 40); assert.equal(f1.meter, 18 + 18 + 24);
});
test('the cap', () => {
  const s = near(); s.fighters[0].meter = 990;
  tap(s, IN.LIGHT); run(s, 4);
  assert.equal(s.fighters[0].meter, 1000);
});
test('not full: no super', () => {
  const s = near(); s.fighters[0].meter = 999;
  tap(s, IN.SUPER); run(s, 20);
  assert.equal(s.fighters[0].action, 'idle');
});
test('full: freeze, then 320', () => {
  const s = near(); const [f0, f1] = s.fighters;
  f0.meter = 1000;
  const ev = [...runCollect(s, 1, IN.SUPER)];
  assert.equal(f0.meter, 0); assert.equal(s.freeze, 40);
  ev.push(...runCollect(s, 45));
  assert.ok(ev.some((e) => e.type === 'superflash'));
  assert.equal(f1.hp, HP(s, 1));
  run(s, 1);
  assert.equal(f1.hp, HP(s, 1) - 320);
  assert.equal(f1.action, 'knockdown');
});
test('ended by a blow on its very first tick: the FEDE is spent, and nothing stands still for a super that is no more', () => {
  const s = place(newFight(), 400, 480), [, g] = s.fighters; g.meter = 1000;
  tap(s, IN.LIGHT); run(s, 3); tap(s, 0, IN.SUPER);
  assert.ok(s.events.some((e) => e.type === 'superflash')); assert.deepEqual([g.action, s.freeze], ['hitstun', 0]); assert.ok(g.meter < 100);
});
test('blocked: 40', () => {
  const s = near(); s.fighters[0].meter = 1000;
  tap(s, IN.SUPER, IN.RIGHT); run(s, 46, 0, IN.RIGHT);
  assert.equal(s.fighters[1].hp, HP(s, 1) - 40);
});
test('cancel from a special during its hitstop: one that leaves him standing, or one he has guarded', () => {
  for (const [id, hold, connect, sup] of [['gesu', 0, 'hit', 'cacciata'], ['babbo', IN.RIGHT, 'block', 'tormenta']]) {
    const s = place(newFight({ chars: [id, 'babbo'] }), 400, 500), [f0] = s.fighters;
    f0.meter = 1000;
    tap(s, IN.SPECIAL | IN.RIGHT, hold);
    let n = 0; while (f0.moveConnect === null && n++ < 40) run(s, 1, 0, hold);
    assert.equal(f0.moveConnect, connect);
    assert.ok(s.hitstop > 0);
    tap(s, IN.SUPER, hold);
    while (s.hitstop > 0) run(s, 1, 0, hold);
    run(s, 1, 0, hold);
    assert.deepEqual([f0.moveId, f0.meter], [sup, 0]);
  }
});

test('a blow that throws him is not cancelled into the super, which would pass over him: the FEDE stays', () => {
  const s = place(newFight({ chars: ['babbo', 'babbo'] }), 400, 490), [a, d] = s.fighters;
  tap(s, IN.LOW_HEAVY | IN.DOWN);
  while (d.action !== 'knockdown') run(s, 1);
  a.meter = 1000;
  while (s.hitstop) run(s, 1);
  tap(s, IN.SUPER); assert.equal(a.moveId, 'cH');
  run(s, 40); assert.deepEqual([a.action, a.meter], ['idle', 1000]); // nor does the press come out later
});
test('nor on Gesu while he rises', () => {
  const s = place(newFight(), 400, 490), [a, g] = s.fighters;
  g.hp = 20; tap(s, IN.LIGHT);
  while (g.action !== 'risorge') run(s, 1);
  a.meter = 1000;
  while (s.hitstop) run(s, 1);
  tap(s, IN.SUPER); run(s, 20); assert.equal(a.meter, 1000);
});
test('a special there is still a good trick: the nail under a man who falls', () => {
  const s = place(newFight({ chars: ['giuseppe', 'babbo'] }), 400, 490), [a, d] = s.fighters;
  tap(s, IN.LOW_HEAVY | IN.DOWN);
  while (d.action !== 'knockdown') run(s, 1);
  while (s.hitstop) run(s, 1);
  tap(s, IN.SPECIAL | IN.LEFT); assert.equal(a.moveId, 'chiodo');
});

// All the COLPO of his string, then the fall. `then(b, tick)` presses whatever it wants, `tick` counts from the last blow.
function stringOf(id) {
  const { moves } = getChar(id), string = [];
  for (let m = 'L1'; m; m = moves[m].chain) string.push(m);
  return string;
}
function afterTheString([me, foe], side, then) {
  const s = place(newFight({ chars: side ? [foe, me] : [me, foe] }), 400, 470), a = s.fighters[side], b = s.fighters[1 - side];
  const mine = (bits) => (side ? [0, bits] : [bits, 0]), got = { on: null, hit: false }, all = stringOf(me).length;
  a.meter = 1000;
  let blows = 0, t = 0;
  for (let i = 0; i < 260; i++) {
    const was = b.action;
    tap(s, ...mine(blows < all ? (i % 6 === 0 ? IN.LIGHT : 0) : then(b, t++)));
    if (s.events.some((e) => e.type === 'superflash')) got.on = was;
    else if (s.events.some((e) => e.type === 'hit')) { blows += 1; got.hit = got.on !== null; }
  }
  assert.ok(blows >= all, `${me} and ${foe}: the string did not land`);
  return { ...got, meter: a.meter };
}
const PAIRS = ROSTER_ORDER.flatMap((a) => ROSTER_ORDER.map((b) => [a, b]));
test('SUPER tapped after a string that throws him: it waits until he gets up, and then it hits', () => {
  for (const pair of PAIRS) for (const side of [0, 1]) for (const every of [1, 3, 6]) {
    const got = afterTheString(pair, side, (b, t) => (t % every === 0 ? IN.SUPER : 0));
    assert.ok(got.hit, `${pair}, side ${side}, a tap every ${every}: the super began on a man in ${got.on} and hit nobody`);
  }
});
test('one press: refused while he falls and lies there, with the FEDE untouched; good from the first tick he gets up', () => {
  for (const pair of PAIRS) for (const state of ['knockdown', 'down', 'getup']) {
    let done = false;
    const got = afterTheString(pair, 0, (b) => (!done && b.action === state ? (done = true, IN.SUPER) : 0));
    assert.ok(done, `${pair}: never in ${state}`);
    if (state === 'getup') assert.ok(got.hit, `${pair}: missed him`);
    else assert.deepEqual([got.on, got.meter], [null, 1000], `${pair}, ${state}`);
  }
});
