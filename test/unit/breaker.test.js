import test from 'node:test';
import assert from 'node:assert/strict';
import { IN } from '../../src/sim/constants.js';
import { newFight, run, tap, place, HP, runCollect } from '../helpers/sim.js';

// two L1 hits in: Gesu (f1) is in hitstun with a combo of 2
function comboed(meter = 500) {
  const s = place(newFight(), 400, 480); const [, f1] = s.fighters;
  f1.meter = meter;
  tap(s, IN.LIGHT); run(s, 5); tap(s, IN.LIGHT); run(s, 12);
  assert.equal(f1.comboHits, 2); assert.equal(f1.action, 'hitstun');
  return s;
}
const press = (s, bit) => runCollect(s, 3).concat((tap(s, 0, bit), s.events), runCollect(s, 3));
// the hits give Gesu +18 each, so 500 at the start is 536 when he presses

test('a matching heavy breaks the combo for 500', () => {
  const s = comboed(500); const [f0, f1] = s.fighters;
  const m = f1.meter;
  const ev = press(s, IN.HEAVY);
  assert.ok(ev.some((e) => e.type === 'breaker' && e.idx === 1));
  assert.equal(f1.meter, m - 500);
  assert.equal(f1.comboHits, 0);
  assert.equal(f0.action, 'hitstun');
});
test('the wrong height does nothing', () => {
  const s = comboed(500); const [, f1] = s.fighters;
  const ev = press(s, IN.LOW_HEAVY);
  assert.ok(!ev.some((e) => e.type === 'breaker'));
  assert.equal(f1.comboHits, 2);
});
test('not enough FEDE', () => {
  const s = comboed(400); // 400 + 36 < 500
  assert.ok(!press(s, IN.HEAVY).some((e) => e.type === 'breaker'));
});
test('not on the first hit', () => {
  const s = place(newFight(), 400, 480); const [, f1] = s.fighters;
  f1.meter = 900;
  tap(s, IN.LIGHT); run(s, 4);
  assert.equal(f1.comboHits, 1);
  assert.ok(!press(s, IN.HEAVY).some((e) => e.type === 'breaker'));
});
test('a low hit is broken with the low heavy', () => {
  const s = place(newFight(), 400, 480); const [, f1] = s.fighters;
  f1.meter = 600;
  tap(s, IN.LOW_LIGHT); run(s, 8);
  assert.equal(f1.action, 'hitstun');
  f1.comboHits = 2; // as if a second hit had landed
  assert.equal(f1.hitHeight, 'low');
  assert.ok(press(s, IN.LOW_HEAVY).some((e) => e.type === 'breaker'));
});

const reeling = { action: 'hitstun', stun: 20, comboHits: 2, hitKind: 'normal', hitHeight: 'high', meter: 900 };
test('it is worth the same on both sides, also against a super pressed on the same tick', () => {
  const got = [0, 1].map((att) => {
    const s = place(newFight({ chars: ['babbo', 'babbo'] }), 400, 520), a = s.fighters[att], d = s.fighters[1 - att];
    a.meter = 1000; Object.assign(d, reeling);
    tap(s, ...(att === 0 ? [IN.SUPER, IN.HEAVY] : [IN.HEAVY, IN.SUPER]));
    const { meter } = a;
    let n = 0;
    for (; a.action === 'hitstun'; n++) run(s, 1);
    return { meter, n };
  });
  assert.deepEqual(got[0], got[1]); assert.equal(got[0].meter, 1000); // the super never started
});
test('two who break on the same tick are both free', () => {
  const s = place(newFight({ chars: ['babbo', 'babbo'] }), 400, 520);
  for (const f of s.fighters) Object.assign(f, structuredClone(reeling));
  tap(s, IN.HEAVY, IN.HEAVY);
  assert.deepEqual(s.fighters.map((f) => [f.action, f.meter]), [['idle', 400], ['idle', 400]]);
  assert.equal(s.fighters[0].vx, -s.fighters[1].vx); assert.ok(s.fighters[0].vx < 0);
});
test('nobody breaks the combo of a dead man: Gesu goes on rising', () => {
  const s = place(newFight({ chars: ['gesu', 'babbo'] }), 400, 480), [g, b] = s.fighters;
  Object.assign(b, structuredClone(reeling)); g.hp = 0; run(s, 1);
  assert.equal(g.action, 'risorge');
  tap(s, 0, IN.HEAVY);
  assert.deepEqual([g.action, g.hp, b.meter], ['risorge', 0, 900]);
});
test('nor the one of a man who is on the floor himself: he does not stand up for it', () => {
  for (const action of ['knockdown', 'down']) {
    const s = place(newFight({ chars: ['gesu', 'babbo'] }), 400, 480), [g, b] = s.fighters; Object.assign(b, structuredClone(reeling)); Object.assign(g, { action, y: action === 'down' ? 0 : 60 });
    tap(s, 0, IN.HEAVY); assert.deepEqual([g.action, b.meter], [action, 900]);
  }
});
