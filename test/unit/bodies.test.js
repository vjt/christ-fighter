import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, STAGE } from '../../src/sim/constants.js';
import pacco from '../../src/sim/carismi/pacco.js';
import { lend } from '../helpers/lend.js';

// A second body, on numbers lent to Babbo Natale: `runs`, a thing that goes along the floor; `late`, one that stands before him and takes its time; `back`, one that comes out behind the other one; `paw`, that only his Carisma calls.
const blow = { damage: 40, chip: 4, hitstun: 20, blockstun: 16, hitstop: 8, push: 4 };
const { newFight, place, run, runCollect, tap, HP, cpuInput, step } = await lend({ babbo: {
  moves: {
    runs: { kind: 'special', only: true, startup: 8, recovery: 10, guard: 'low', helper: { x: 40, vx: 11, startup: 0, active: 70, recovery: 0, hitbox: { x: 10, y: 0, w: 56, h: 36 }, ...blow }, cancel: [], pose: 'cjab' },
    late: { kind: 'special', startup: 4, recovery: 20, guard: 'mid', helper: { x: 60, startup: 20, active: 5, recovery: 14, hitbox: { x: 30, y: 60, w: 90, h: 100 }, ...blow }, cancel: [], pose: 'offer' },
    back: { kind: 'special', startup: 4, recovery: 20, guard: 'mid', helper: { from: 'behind', x: 45, startup: 20, active: 5, recovery: 14, hitbox: { x: 30, y: 60, w: 90, h: 100 }, ...blow }, cancel: [], pose: 'offer' },
    paw: { kind: 'helper', guard: 'mid', startup: 0, active: 0, recovery: 0, cancel: [], pose: 'idle', helper: { x: 10, startup: 8, active: 4, recovery: 10, hitbox: { x: 60, y: 100, w: 110, h: 50 }, ...blow, damage: 35 } },
  },
  commands: { special: { n: 'regalo', f: 'runs', u: 'late', b: 'back' } },
}, germano: { moves: { hides: { kind: 'special', startup: 6, active: 24, recovery: 22, guard: 'mid', hitbox: null, gone: [6, 29], cancel: [], pose: 'crouch' } }, commands: { special: { n: 'hides', f: 'hides', u: 'hides', b: 'hides' } }, ai: { vsProjectile: 'n' } } });
const RUNS = IN.SPECIAL | IN.SW_RIGHT, LATE = IN.SPECIAL | IN.SW_UP, BACK = IN.SPECIAL | IN.SW_LEFT;
const fight = (x0 = 500, x1 = 900, chars = ['babbo', 'gesu']) => run(place(newFight({ chars }), x0, x1), 1);
const hits = (ev) => ev.filter((e) => e.type === 'hit');
const until = (s, f, ...bits) => { let n = 0; while (!f()) { run(s, 1, ...bits); n += 1; assert.ok(n < 300, 'it never comes'); } return n; };
const withHooks = (hooks, f) => { Object.assign(pacco, hooks); try { return f(); } finally { for (const k of Object.keys(hooks)) delete pacco[k]; } };

test('one runs from in front of him along the floor, strikes once, and is gone', () => {
  const s = fight(), [f, o] = s.fighters; tap(s, RUNS); until(s, () => s.bodies.length); assert.deepEqual(s.bodies, [{ owner: 0, move: 'runs', x: f.x + 40, facing: 1, tick: 0 }]); assert.deepEqual(s.events.filter((e) => e.type === 'body'), [{ type: 'body', idx: 0, move: 'runs' }]);
  run(s, 1); assert.equal(s.bodies[0].x, f.x + 51); const [e, ...more] = hits(runCollect(s, 80)); assert.deepEqual([e.attacker, e.move, e.damage, more.length], [0, 'runs', 40, 0]); assert.equal(HP(s, 1) - o.hp, 40); assert.deepEqual(s.bodies, []); assert.ok(o.x > 900);
});
test('who jumps it is not struck; it goes when its time is over, and at the wall', () => {
  const s = fight(500, 700), [, o] = s.fighters; tap(s, RUNS); until(s, () => s.bodies.length); o.y = 250; o.vy = 0; o.action = 'jump'; assert.deepEqual(hits(runCollect(s, 15)), []); const n = until(s, () => !s.bodies.length); assert.equal(n + 15, 70);
  const t = fight(STAGE.WALL_R - 300, STAGE.WALL_R - 60); tap(t, RUNS); until(t, () => t.bodies.length); t.fighters[1].y = 300; t.fighters[1].vy = 6; t.fighters[1].action = 'jump'; assert.ok(until(t, () => !t.bodies.length) < 30);
});
test('it is guarded as its move says, away from him who sent it', () => {
  for (const [held, blocked] of [[IN.RIGHT | IN.DOWN, true], [IN.RIGHT, false], [IN.LEFT | IN.DOWN, false]]) { const s = fight(500, 700); tap(s, RUNS, held); const [e] = hits(runCollect(s, 60, 0, held)); assert.equal(e.blocked, blocked); }
});
test('at the wall it stays on the stage, and he who sent it is not pushed back by the wall behind the other one', () => {
  const s = fight(STAGE.WALL_R - 90, STAGE.WALL_R); tap(s, LATE); until(s, () => s.bodies.length); assert.equal(s.bodies[0].x, Math.min(STAGE.WALL_R, s.fighters[0].x + 60));
  const t = fight(STAGE.WALL_R - 400, STAGE.WALL_R), { x } = t.fighters[0]; tap(t, RUNS); assert.equal(hits(runCollect(t, 60)).length, 1); assert.equal(t.fighters[0].x, x);
});
test('nobody is stopped by it and nobody touches it', () => {
  const s = fight(500, 740), [, o] = s.fighters; tap(s, LATE); until(s, () => s.bodies.length); const [b] = s.bodies, { x } = o; run(s, 1, 0, IN.LIGHT); run(s, 6); assert.deepEqual([s.bodies.length, s.bodies[0].x], [1, b.x]); assert.equal(o.x, x);
});
test('its owner is struck, or taken: it goes if it has not begun to strike, and goes on if it has', () => {
  for (const bits of [IN.LIGHT, IN.LIGHT | IN.LOW_LIGHT]) { const s = fight(); tap(s, LATE); until(s, () => s.bodies.length); run(s, 3); s.fighters[1].x = 590; tap(s, 0, bits); until(s, () => ['hitstun', 'held'].includes(s.fighters[0].action)); assert.deepEqual(s.bodies, []); }
  const t = fight(); tap(t, RUNS); until(t, () => t.bodies.length); t.fighters[1].x = 590; t.bodies[0].x = 800; tap(t, 0, IN.LIGHT); until(t, () => t.events.some((e) => e.type === 'hit')); assert.equal(t.bodies.length, 1);
});
test('one at a time: while it is there the button of an `only` gives his plain special, and none comes for a second call', () => {
  const s = fight(400, 1500), [f] = s.fighters; tap(s, RUNS); until(s, () => s.bodies.length); until(s, () => f.action === 'idle'); tap(s, RUNS); assert.equal(f.moveId, 'regalo');
  const t = fight(400, 1500); tap(t, LATE); until(t, () => t.bodies.length); until(t, () => t.fighters[0].action === 'idle'); assert.equal(t.bodies.length, 1); const [b] = t.bodies; tap(t, LATE); run(t, 5); assert.deepEqual(t.bodies, [b]);
});
test('his Carisma calls one by itself, and may keep one away from him', () => {
  withHooks({ calls: (state, f) => (f.idx === 0 && state.timer % 100 === 0 ? 'paw' : null) }, () => {
    const s = fight(500, 590), ev = runCollect(s, 260), bodies = ev.filter((e) => e.type === 'body'); assert.ok(bodies.length >= 2); assert.ok(bodies.every((e) => e.idx === 0 && e.move === 'paw')); assert.equal(hits(ev).length, bodies.length); assert.equal(s.fighters[0].action, 'idle'); assert.equal(s.fighters[0].moveConnect, null);
  });
  withHooks({ lacks: (state, f, id) => id === 'runs' }, () => { const s = fight(); tap(s, RUNS); assert.equal(s.fighters[0].moveId, 'regalo'); });
});
test('what it strikes with is a blow like the others: the armor of the other one takes it, and a move that has struck with it is one that has connected', () => {
  const s = fight(500, 610, ['babbo', 'giuseppe']); tap(s, RUNS, IN.SPECIAL); const [e] = hits(runCollect(s, 40)); assert.ok(e.armored);
  const t = fight(500, 610); tap(t, RUNS); until(t, () => hits(t.events).length); assert.equal(t.fighters[0].moveConnect, 'hit');
});
test('one comes out behind the other one, turned to him who sent it, and strikes him toward him; at the wall too, and from both sides', () => {
  for (const [x0, x1] of [[500, 900], [900, 500], [STAGE.WALL_R - 300, STAGE.WALL_R], [STAGE.WALL_L + 300, STAGE.WALL_L]]) {
    const s = fight(x0, x1, ['babbo', 'babbo']), [f, o] = s.fighters, to = Math.sign(x1 - x0); tap(s, to > 0 ? BACK : IN.SPECIAL | IN.SW_RIGHT); until(s, () => s.bodies.length);
    const [b] = s.bodies; assert.equal(b.x, Math.max(STAGE.WALL_L, Math.min(STAGE.WALL_R, o.x + 45 * to))); assert.equal(b.facing, -to);
    const { x } = o, [e, ...more] = hits(runCollect(s, 45)); assert.deepEqual([e.move, e.blocked, e.dir, more.length], ['back', false, -to, 0]); assert.ok((o.x - x) * to < 0, `${x} ${o.x}`); assert.equal(f.x, x0);
  }
});
test('one that comes out before him who sent it pushes away from him, not from it, even when the other one is past it', () => {
  const s = fight(); tap(s, RUNS); until(s, () => s.bodies.length); run(s, 10); const [b] = s.bodies, [f, o] = s.fighters; o.x = b.x + 5; assert.ok(o.x > f.x);
  const [e] = hits(runCollect(s, 1)); assert.deepEqual([e.move, e.dir], ['runs', 1]);
});
test('its blow is guarded away from him who sent it, not from it; who walks at him is out of it', () => {
  const at = (held) => { const s = fight(500, 900, ['babbo', 'babbo']); tap(s, BACK, held); return hits(runCollect(s, 45, 0, held)); };
  assert.deepEqual(at(IN.RIGHT).map((e) => e.blocked), [true]); assert.deepEqual(at(0).map((e) => e.blocked), [false]); assert.deepEqual(at(IN.LEFT), []);
});
test('when the round is over what is there goes on and strikes nobody, none comes, and the next round begins with none', () => {
  const s = fight(500, 1500, ['babbo', 'babbo']); tap(s, LATE); s.fighters[1].hp = 0; run(s, 1); assert.equal(s.phase, 'ko'); run(s, 20); assert.deepEqual(s.bodies, []);
  const t = fight(500, 1500, ['babbo', 'babbo']); tap(t, RUNS); until(t, () => t.bodies.length); t.fighters[1].hp = 0; run(t, 2); assert.equal(t.phase, 'ko'); const { x } = t.bodies[0]; run(t, 5); assert.ok(t.bodies[0].x > x); while (t.phase !== 'fight') run(t, 1); assert.deepEqual(t.bodies, []);
});
test('it takes away a double that it touches and goes on, and clears a cloud', () => {
  const s = fight(500, 1000, ['babbo', 'gesu']); s.doubles = [{ owner: 1, dx: -200, life: 200 }]; tap(s, RUNS); const ev = runCollect(s, 70); assert.ok(ev.some((e) => e.type === 'undouble')); assert.equal(hits(ev).length, 1);
  const t = fight(500, 1000, ['babbo', 'bue']); t.hazards = [{ owner: 1, move: 'fiato', x: 700, y: 0, w: 90, h: 110, life: 200 }]; tap(t, RUNS); assert.ok(runCollect(t, 40).some((e) => e.type === 'cleared'));
});
test('the computer jumps over one that runs at it, or guards it low; and one that stands where it gets to him does not strike him often', () => {
  let taken = 0, jumped = 0, all = 0; for (let seed = 1; seed <= 60; seed++) {
    const s = run(place(newFight({ chars: ['babbo', 'gesu'], cpu: [null, 'inquisitore'], seed }), 400, 850), 1); let over = false; tap(s, RUNS); all += 1;
    for (let t = 0; t < 70; t++) { step(s, [0, cpuInput(s, 1)]); over ||= s.bodies.length > 0 && s.fighters[1].y > 0; taken += hits(s.events).some((h) => h.move === 'runs' && !h.blocked); } jumped += over;
  }
  assert.ok(taken < all / 3, `${taken} of ${all} struck`); assert.ok(jumped > all / 4, `${jumped} of ${all} in the air`);
  let struck = 0; for (let seed = 1; seed <= 60; seed++) {
    const s = run(place(newFight({ chars: ['babbo', 'gesu'], cpu: [null, 'inquisitore'], seed }), 500, 600), 1); tap(s, LATE); for (let t = 0; t < 50; t++) { step(s, [0, cpuInput(s, 1)]); struck += hits(s.events).some((e) => e.move === 'late' && !e.blocked); }
  }
  assert.ok(struck < all / 4, `${struck} of ${all}`);
});
// What the hardest computer does about one that runs at it from `apart` away, 40 times, if it sees it: it does nothing but guard and answer until then. How often it hides, how often it is struck.
function answers(who, apart) {
  let hides = 0, struck = 0; for (let seed = 1; seed <= 40; seed++) {
    const s = run(place(newFight({ chars: ['babbo', who], cpu: [null, 'inquisitore'], seed }), 400, 400 + apart), 1), [, b] = s.fighters; cpuInput(s, 1); b.ai.until = 1e9; b.ai.hold = 0; tap(s, RUNS); until(s, () => s.bodies.length);
    while (s.bodies.length) { const his = cpuInput(s, 1); hides += !!(his & IN.SPECIAL); step(s, [0, his]); struck += !b.ai.caught && hits(s.events).some((e) => !e.blocked); if (his & IN.SPECIAL) break; }
  }
  return { hides, struck };
}
test('one that runs is an own thing for the hardest computer: who hides from what is thrown hides from it, if he is himself again before the next one can come, and always if the Carisma of the other one keeps that away', () => {
  assert.ok(answers('germano', 480).hides >= 24); assert.equal(answers('germano', 900).hides, 0); // from there it has run for so long that the next one is near
  const keeps = (what) => ({ lacks: (state, f, id) => id === what && state.bodies.length > 0 }); withHooks(keeps('runs'), () => assert.ok(answers('germano', 900).hides >= 24)); withHooks(keeps('regalo'), () => assert.equal(answers('germano', 900).hides, 0));
});
test('and it does not sink into the belly of Mario, as what is thrown does: he jumps over it, or guards it low, and does not walk into it', () => {
  for (const apart of [200, 280, 360, 440]) assert.equal(answers('mario', apart).struck, 0, `from ${apart}`);
});
test('the strongest computer walks out of the way of one that comes behind it, and does not wait for it on its guard', () => {
  let out = 0; const all = 60; for (let seed = 1; seed <= all; seed++) {
    const s = run(place(newFight({ chars: ['babbo', 'gesu'], cpu: [null, 'inquisitore'], seed }), 500, 1000), 1); tap(s, BACK); until(s, () => s.bodies.length); let hit = false;
    for (let t = 0; t < 45; t++) { step(s, [0, cpuInput(s, 1)]); hit ||= hits(s.events).some((e) => e.move === 'back'); } out += !hit;
  }
  assert.ok(out > (3 * all) / 4, `${out} of ${all}`);
});
