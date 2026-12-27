import test from 'node:test';
import assert from 'node:assert/strict';
import { IN, RULES, STAGE } from '../../src/sim/constants.js';
import pacco from '../../src/sim/carismi/pacco.js';
import { lend } from '../helpers/lend.js';

// What is thrown may have more than one form, be heavy, come back, land, and be several: on numbers lent to four of them.
const thing = { x: 60, y: 100, w: 40, h: 40, vx: 6, life: 100, damage: 50, chip: 5, hitstun: 20, blockstun: 16, hitstop: 10, push: 8 };
const cast = (projectile, more = {}) => ({ kind: 'special', startup: 5, recovery: 10, guard: 'mid', projectile: { ...thing, ...projectile }, cancel: [], pose: 'cast', ...more });
const special = { n: 'plain', f: 'heavy', u: 'plain', b: 'plain' };
const lies = { x: 0, y: 0, w: 60, h: 70, life: 50, max: 1, damage: 30, chip: 3, hitstun: 20, blockstun: 16, hitstop: 10, push: 8 };
const { getChar, newFight, place, run, runCollect, tap, cpuInput, step } = await lend({
  babbo: { moves: { plain: cast({ forms: { big: { y: 80, w: 90, h: 90, damage: 80 } } }), heavy: cast({ heavy: true }), all: { ...cast({ heavy: true, damage: 200 }), kind: 'super', startup: 1 }, shut: cast({}, { startup: 14, invuln: [1, 13] }), opens: cast({}, { startup: 14, invuln: [1, 3] }) }, commands: { special, super: 'all' } },
  giuseppe: { moves: { bastone: { kind: 'special', startup: 3, active: 30, recovery: 10, damage: 40, chip: 0, hitstun: 10, blockstun: 10, hitstop: 5, push: 5, guard: 'mid', armor: 1, hitbox: { x: 40, y: 100, w: 20, h: 20 }, cancel: [], pose: 'jab' } }, commands: { special: { n: 'bastone', f: 'bastone', u: 'bastone', b: 'bastone' } } },
  asinello: { moves: { sasso: cast({}) } },
  gesu: { moves: { slipper: cast({ returns: 20 }), washer: cast({ vy: 6, g: 1, lands: true }, { hazard: lies, only: true }), leap: { kind: 'special', startup: 4, active: 30, recovery: 0, damage: 40, chip: 0, hitstun: 10, blockstun: 10, hitstop: 5, push: 5, guard: 'mid', hitbox: { x: 0, y: 0, w: 40, h: 40 }, rise: 10, hop: 5, landRecovery: 6, cancel: [], pose: 'jump' },
                   three: { ...cast({ shots: [{ at: 0, vx: 3 }, { at: 8 }, { at: 16, vx: 9, y: 140 }], hitstun: 40 }), kind: 'super', startup: 1, recovery: 30 } }, commands: { special: { n: 'slipper', f: 'washer', u: 'leap', b: 'washer' }, super: 'three' } },
});
const AHEAD = [IN.SW_RIGHT, IN.SW_LEFT];
const fight = (chars = ['babbo', 'babbo'], x0 = 400, x1 = 900) => run(place(newFight({ chars }), x0, x1), 1);
const hits = (ev) => ev.filter((e) => e.type === 'hit');
const flying = (s) => s.projectiles.map((p) => [p.owner, p.move]);

test('a form is other numbers over the plain ones, from the moment that it leaves until it lands; his Carisma says which', () => {
  const asked = []; pacco.formOf = (state, f, move) => { asked.push(move.pose); return f.idx === 0 ? 'big' : null; };
  try {
    const s = fight(); tap(s, IN.SPECIAL, IN.SPECIAL); run(s, 4); assert.equal(s.projectiles.length, 0); run(s, 1);
    assert.deepEqual(s.projectiles.map((p) => [p.owner, p.y, p.w, p.h, p.vx, p.form]), [[0, 80, 90, 90, 6, 'big'], [1, 100, 40, 40, -6, undefined]]);
    assert.deepEqual(asked, ['cast', 'cast'], 'once for each, on the tick on which it leaves');
    s.projectiles.splice(1); assert.deepEqual(hits(runCollect(s, 90)).map((e) => e.damage), [80]);
  } finally { delete pacco.formOf; }
});
test('two that meet are both gone; a heavy one goes on through a plain one, and two heavy ones stop each other', () => {
  for (const [one, other, left] of [[0, 0, []], [AHEAD[0], 0, [[0, 'heavy']]], [0, AHEAD[1], [[1, 'heavy']]], [AHEAD[0], AHEAD[1], []]]) {
    const s = fight(['babbo', 'babbo'], 400, 1100); tap(s, IN.SPECIAL | one, IN.SPECIAL | other); run(s, 6); assert.equal(s.projectiles.length, 2);
    for (let i = 0; i < 50; i++) run(s, 1); assert.deepEqual(flying(s), left);
  }
});
test('a super that is thrown breaks armor as every super does; what is thrown by a special does not', () => {
  for (const [press, meter, armored] of [[IN.SPECIAL, 0, true], [IN.SUPER, RULES.METER_MAX, false]]) {
    const s = fight(['babbo', 'giuseppe'], 400, 640); s.fighters[0].meter = meter; tap(s, press); const ev = [];
    for (let i = 0; i < 90 && !hits(ev).length; i++) ev.push(...runCollect(s, 1, 0, s.fighters[1].action === 'attack' ? 0 : IN.SPECIAL));
    assert.equal(!!hits(ev)[0].armored, armored); assert.equal(s.fighters[1].action === 'attack', armored);
  }
});
test('what takes the things of the other one out of the air leaves his own, and a heavy one', () => {
  for (const [press, left] of [[0, [[1, 'sasso']]], [AHEAD[0], [[0, 'heavy'], [1, 'sasso']]]]) {
    const s = fight(['babbo', 'asinello'], 300, 600); tap(s, IN.SPECIAL | press); while (!(s.projectiles[0]?.x >= 410)) run(s, 1);
    s.projectiles.push({ ...s.projectiles[0], owner: 1, move: 'sasso', x: 580, vx: 0 }); // in the bray too
    tap(s, 0, IN.SPECIAL); run(s, getChar('asinello').moves.raglio.startup); assert.deepEqual(flying(s), left);
  }
});
test('a heavy one goes on through a double, which is gone; another is spent on it', () => {
  for (const [press, left] of [[0, []], [AHEAD[0], [[0, 'heavy']]]]) {
    const s = fight(['babbo', 'gesu'], 300, 1100); s.doubles.push({ owner: 1, dx: -300, life: 300 }); tap(s, IN.SPECIAL | press); while (s.doubles.length) run(s, 1); assert.deepEqual(flying(s), left);
  }
});

// One that comes back, one that lands, several of one move, and one who goes up and forward.
const thrower = (bits, x0 = 400, x1 = 1500, foe = 'babbo') => { const s = fight(['gesu', foe], x0, x1); s.fighters[0].meter = RULES.METER_MAX; tap(s, bits); return s; };
test('one that comes back turns at its age to where he who threw it is by then, and is gone when he has it again', () => {
  const s = thrower(IN.SPECIAL), [f] = s.fighters; run(s, 5); const [p] = s.projectiles, x = p.x; run(s, 19); assert.deepEqual([p.x, p.vx, p.back], [x + 19 * 6, 6, undefined]); run(s, 1); assert.deepEqual([p.x, p.vx, p.back], [x + 20 * 6, -6, true]);
  while (f.action !== 'idle') run(s, 1); let n = 0; while (s.projectiles.length) { run(s, 1, IN.LEFT); n += 1; } assert.ok(f.x < 400 && p.x - p.w / 2 > f.x && p.x - p.w / 2 <= f.x + 28 + 6, `${p.x} ${f.x}`); assert.ok(n > 10);
});
test('it passes under him if he has jumped, and does not wait for him: past him it is gone', () => {
  const s = thrower(IN.SPECIAL), [f] = s.fighters; run(s, 30); const [p] = s.projectiles; f.x = p.x - 110; p.y = 20; while (s.projectiles.length && f.action !== 'jump') run(s, 1, IN.UP);
  let least = Infinity; while (s.projectiles.length) { run(s, 1); least = Math.min(least, Math.abs(p.x - f.x)); } assert.ok(f.y > 0 && least < p.w, 'it went under him'); assert.ok((f.x - p.x) * -6 <= 0);
});
test('on its way home it strikes as it did on its way out, once in all, and pushes away from him who threw it', () => {
  const s = thrower(IN.SPECIAL, 400, 700), [, o] = s.fighters; run(s, 6); o.y = 300; o.vy = 0; o.action = 'jump'; while (!s.projectiles[0].back) { run(s, 1); o.y = 300; o.vy = 0; } Object.assign(o, { x: s.projectiles[0].x - 60, y: 0, action: 'idle', vx: 0 });
  const at = o.x, [e, ...more] = hits(runCollect(s, 40)); assert.deepEqual([e.move, e.damage], ['slipper', thing.damage]); assert.ok(o.x > at, 'pushed away from him'); assert.deepEqual(more, []); assert.equal(s.projectiles.length, 0);
});
test('only one at a time, also while it comes home', () => {
  const s = thrower(IN.SPECIAL), [f] = s.fighters; while (!s.projectiles[0]?.back || f.action !== 'idle') run(s, 1); tap(s, IN.SPECIAL); assert.equal(f.action, 'idle'); assert.equal(s.projectiles.length, 1);
});
test('one that lands leaves there what its move leaves on the floor; he has only that one, and until it is over that button gives his plain special', () => {
  const s = thrower(IN.SPECIAL | IN.SW_RIGHT), [f] = s.fighters; run(s, 5); assert.deepEqual([s.projectiles.length, s.hazards.length], [1, 0], 'nothing is left where he stands'); let x = 0; while (s.projectiles.length) { x = s.projectiles[0].x; run(s, 1); }
  assert.deepEqual(s.hazards, [{ owner: 0, move: 'washer', x: x + 6, y: 0, w: 60, h: 70, life: 49 }], 'and it is there from this very tick');
  while (f.action !== 'idle') run(s, 1); tap(s, IN.SPECIAL | IN.SW_RIGHT); assert.equal(f.moveId, 'slipper'); while (s.hazards.length || f.action !== 'idle' || s.projectiles.length) run(s, 1); tap(s, IN.SPECIAL | IN.SW_RIGHT); assert.equal(f.moveId, 'washer');
});
test('one that strikes in the air does not land; one that comes down after the end of the round leaves nothing', () => {
  const s = thrower(IN.SPECIAL | IN.SW_RIGHT, 400, 520); assert.equal(hits(runCollect(s, 40)).length, 1); assert.deepEqual([s.projectiles.length, s.hazards.length], [0, 0]);
  const t = thrower(IN.SPECIAL | IN.SW_RIGHT); run(t, 8); t.fighters[1].hp = 0; run(t, 1); assert.equal(t.phase, 'ko'); assert.equal(t.projectiles.length, 1); while (t.projectiles.length) run(t, 1); assert.deepEqual(t.hazards, []);
});
test('several of one move leave one after the other, each with what it has of its own, and all of them are said', () => {
  const s = thrower(IN.SUPER), said = []; while (s.freeze) run(s, 1); for (let i = 0; i < 20; i++) { run(s, 1); for (const e of s.events) if (e.type === 'launch') said.push([i, s.projectiles.at(-1).vx, s.projectiles.at(-1).y]); }
  assert.deepEqual(said.map(([i]) => i - said[0][0]), [0, 8, 16]); assert.deepEqual(said.map(([, ...of]) => of), [[3, 100], [6, 100], [9, 140]]);
  const near = thrower(IN.SUPER, 400, 600); assert.deepEqual(hits(runCollect(near, 140)).map((e) => e.move), ['three', 'three'], 'the second one throws him, as whatever strikes twice in a combo, and the third goes over him');
});
test('who is struck between two of them throws no more', () => {
  const s = thrower(IN.SUPER, 400, 1500); while (s.freeze) run(s, 1); run(s, 3); assert.equal(s.projectiles.length, 1); Object.assign(s.fighters[0], { action: 'hitstun', stun: 30, moveId: null }); run(s, 40); assert.equal(s.projectiles.length, 1);
});
test('he goes up and forward, on the side to which he looks, and comes down where that takes him', () => {
  for (const [x1, way] of [[1100, 1], [100, -1]]) { const s = thrower(IN.SPECIAL | IN.SW_UP, 600, x1), [f] = s.fighters; run(s, 4); let n = 0; while (f.y > 0 || n === 0) { run(s, 1); n += 1; } assert.ok(n > 15); assert.ok(Math.abs(f.x - 600 - way * 5 * n) <= 5, `${f.x} after ${n}`); assert.equal(f.vx, 0); }
});
test('the hardest computer does not give its quick punch to who winds up and cannot be touched before the thing has left his hands; who can sooner gets it', () => {
  const punched = (move) => {
    let seen = 0, begun = 0, landed = 0; for (let seed = 1; seed <= 40; seed++) {
      const s = run(place(newFight({ chars: ['babbo', 'germano'], cpu: [null, 'inquisitore'], seed }), 400, 500), 1), [a, b] = s.fighters; cpuInput(s, 1); b.ai.until = 1e9; b.ai.hold = 0; Object.assign(a, { action: 'attack', moveId: move, actionTick: 0 });
      let did = false, hit = false; while (!s.projectiles.length && a.action === 'attack') { step(s, [0, cpuInput(s, 1)]); did ||= b.moveId === getChar('germano').commands.stand.light; hit ||= hits(s.events).some((e) => e.attacker === 1); }
      if (!b.ai.caught) { seen += 1; begun += did; landed += hit; }
    }
    assert.ok(seen >= 24); return { begun: begun / seen, landed: landed / seen };
  };
  assert.deepEqual(punched('opens'), { begun: 1, landed: 1 }); assert.deepEqual(punched('shut'), { begun: 0, landed: 0 });
});
